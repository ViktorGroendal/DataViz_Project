import type { MatchShot, Side } from "../../../types/MatchDetail";
import { useElementSize } from "../shared/useElementSize";
import { SHOT_RESULTS, SHOT_LABEL, summariseShots } from "./matchVisuals";
import { ShotGlyph, ShotMap } from "./ShotMap";

//Both teams' shots on goal side by side, same view (from the shooter) and
//same scale - juxtaposed for direct comparison. Each goal's header doubles
//as its legend: the glyph for each outcome is shown with that team's count,
//so the reader never has to look up a separate key. Blocked shots are only
//counted (they never reached the goal).

interface Team {
    side: Side;
    shortName: string;
    teamName: string;
}

interface Props {
    shots: MatchShot[];
    home: Team;
    away: Team;
    highlightedPlayerId: string | null;
    onHoverPlayer: (playerId: string | null) => void;
    onSelectPlayer: (playerId: string) => void;
    onBenchPlayer?: (playerId: string) => void;
}

export function ShotsSection({ shots, home, away, highlightedPlayerId, onHoverPlayer, onSelectPlayer, onBenchPlayer }: Props) {
    const [ref, { width }] = useElementSize<HTMLDivElement>();
    const pitchWidth = Math.max(200, Math.min(480, (width - 32) / 2));

    return (
        <div ref={ref} className="shots-section">
            {width > 0 &&
                [home, away].map(team => {
                    const teamShots = shots.filter(shot => shot.teamSide === team.side);
                    const summary = summariseShots(teamShots);
                    const onTarget = summary.goal + summary.on_target;
                    return (
                        <div key={team.side} className="shots-section__team" style={{ width: pitchWidth }}>
                            <div className="shots-section__head">
                                <img src={`/svg-logos/clubs/${team.teamName}.svg`} alt="" />
                                <span className="shots-section__name">{team.shortName}</span>
                                <span className="shots-section__total">
                                    {summary.shots} shots · {onTarget} on target · xG {summary.xg.toFixed(2)}
                                </span>
                            </div>
                            <div className="shots-section__legend">
                                {SHOT_RESULTS.map(result => (
                                    <span key={result} title={SHOT_LABEL[result]}>
                                        <ShotGlyph result={result} />
                                        {SHOT_LABEL[result]} <strong>{summary[result]}</strong>
                                    </span>
                                ))}
                            </div>
                            <ShotMap
                                shots={teamShots}
                                width={pitchWidth}
                                highlightedPlayerId={highlightedPlayerId}
                                onHoverPlayer={onHoverPlayer}
                                onSelectPlayer={onSelectPlayer}
                                onBenchPlayer={onBenchPlayer}
                            />
                        </div>
                    );
                })}
        </div>
    );
}
