import { benchHandlers } from "../shared/benchGesture";
import * as d3 from "d3";
import { useEffect, useState } from "react";
import type { Match } from "../../../types/Match";
import type { MatchDetail } from "../../../types/MatchDetail";
import type { TeamPositionsMap } from "../../../types/TeamPosition";
import type { ClubColourMap } from "../../../types/ClubColours";
import { MatchDetailAccessor } from "../../../data/MatchDetailAccessor";
import { ClubColourAccessor } from "../../../data/ClubColourAccessor";
import { PopupWindow } from "../shared/PopupWindow";
import { formatStanding, matchStanding, standingCaption } from "../shared/matchStanding";
import { matchSideColours } from "../shared/matchColours";
import { usePrefersDark } from "../shared/usePrefersDark";
import { EventIcon, MomentumChart } from "./MomentumChart";
import { EVENT_LABEL, type EventKind } from "./matchEvents";
import { buildPercentileTable, glyphValues, type PercentileTable } from "../../../data/performancePercentiles";
import { ShotsSection } from "./ShotsSection";
import { LineupPitches, type LineupMode } from "./LineupPitches";
import { PlayerWindow } from "./PlayerWindow";
import type { FilterResult } from "../../../data/matchFilters";
import "./MatchWindow.css";
import "./MatchParts.css";

//The "zoom" level of the drill-down: Overview -> MATCH -> player.
//
//Opens as a pop-up window over the Overview when a match is clicked in the
//waffle or the form chart (hover there still shows the quick tooltip).
//Like the Overview, it starts with an overview of its own - who won, what
//it meant for the table, and how the match unfolded (momentum with goals) -
//then more detail further down: both teams' shot maps and lineups.
//
//Players are linked across the whole window (brushing & linking at the
//match level): hovering a player - on a lineup pitch, a shot or a goal
//marker - highlights all of their involvements in every section, and
//clicking opens their profile in a window inside this one.

const formatKickoff = d3.timeFormat("%A %-d %B %Y, %H:%M");

//Window surface colours from styles/MainHub.css (for the contrast check).
const SURFACE_LIGHT = "#fcfcfb";
const SURFACE_DARK = "#1a1a19";

let clubColoursPromise: Promise<ClubColourMap> | null = null;
//Season percentiles for the player glyphs, built once from every match.
let percentilePromise: Promise<PercentileTable> | null = null;

interface Props {
    match: Match;
    positions: TeamPositionsMap;
    //The Overview filters: when this match passed thanks to player filters,
    //the header lists the players who met them, so the user can find the
    //performance that made the match pass (hover = highlight everywhere in
    //the window, click = open the player).
    filter?: FilterResult | null;
    onClose: () => void;
    //Open straight on this player's window (e.g. from the bench).
    initialPlayerId?: string | null;
    //The bench: this match, and the performances in it.
    benched?: boolean;
    onToggleBench?: () => void;
    isPlayerBenched?: (playerId: string) => boolean;
    onTogglePlayerBench?: (playerId: string) => void;
}

export function MatchWindow({
    match,
    positions,
    filter = null,
    onClose,
    initialPlayerId = null,
    benched = false,
    onToggleBench,
    isPlayerBenched,
    onTogglePlayerBench,
}: Props) {
    const [detail, setDetail] = useState<{ index: number; data: MatchDetail } | null>(null);
    const [clubColours, setClubColours] = useState<ClubColourMap | null>(null);
    const [highlightedPlayerId, setHighlightedPlayerId] = useState<string | null>(null);
    const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(initialPlayerId);
    const [lineupMode, setLineupMode] = useState<LineupMode>("formation");

    function openPlayer(playerId: string) {
        setHighlightedPlayerId(null);
        setSelectedPlayerId(playerId);
    }
    const prefersDark = usePrefersDark();

    useEffect(() => {
        let cancelled = false;
        new MatchDetailAccessor().getMatchDetail(match.index).then(data => {
            if (!cancelled) {
                setDetail({ index: match.index, data });
            }
        });
        return () => {
            cancelled = true;
        };
    }, [match.index]);

    const [percentiles, setPercentiles] = useState<PercentileTable | null>(null);
    useEffect(() => {
        let cancelled = false;
        percentilePromise ??= new MatchDetailAccessor().getAllMatchDetails().then(buildPercentileTable);
        percentilePromise.then(table => {
            if (!cancelled) {
                setPercentiles(table);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        clubColoursPromise ??= new ClubColourAccessor().getPositionsMap();
        clubColoursPromise.then(map => {
            if (!cancelled) {
                setClubColours(map);
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const { home, away } = match;
    const standing = matchStanding(match, positions);
    const title = `${home.shortName} ${home.score}–${away.score} ${away.shortName}`;

    const palette = (code: string) => {
        const club = clubColours?.get(code);
        const fallback = positions.get(code)?.primaryColour ?? "#8a8a8a";
        return { primary: club?.primaryColour ?? fallback, secondary: club?.secondaryColour || undefined };
    };
    const colours = matchSideColours(palette(home.teamCode), palette(away.teamCode), prefersDark ? SURFACE_DARK : SURFACE_LIGHT);

    const data = detail?.index === match.index ? detail.data : null;
    const goalsInData = data?.incidents.filter(incident => incident.type === "goal").length ?? 0;
    const goalsInScore = home.score + away.score;
    const selectedPlayer = data?.players.find(player => player.playerId === selectedPlayerId) ?? null;
    const glyphs =
        data && percentiles ? new Map(data.players.map(player => [player.playerId, glyphValues(player, percentiles)])) : null;
    //Event kinds that occur in this match (for the momentum legend).
    const eventKinds: EventKind[] = data
        ? (Object.keys(EVENT_LABEL) as EventKind[]).filter(kind =>
              kind === "missedPenalty"
                  ? data.shots.some(shot => shot.situation === "penalty" && shot.result !== "goal")
                  : data.incidents.some(incident =>
                        kind === "sub"
                            ? incident.type === "substitution"
                            : kind === "yellow"
                            ? incident.detail === "yellow"
                            : kind === "secondYellow"
                            ? incident.detail === "yellowRed"
                            : kind === "red"
                            ? incident.type === "card" && incident.detail === "red"
                            : kind === "penalty"
                            ? incident.type === "goal" && incident.detail === "penalty"
                            : kind === "ownGoal"
                            ? incident.detail === "ownGoal"
                            : incident.type === "goal" && incident.detail === "regular"
                    )
          )
        : [];

    return (
        <PopupWindow
            crumbs={[{ label: "Overview", onSelect: onClose }, { label: title }]}
            label={`Match: ${title}`}
            onClose={onClose}
            actions={
                onToggleBench && (
                    <button
                        type="button"
                        className="popup-window__bench-button"
                        aria-pressed={benched}
                        onClick={onToggleBench}
                        title="Keep this match on the bench (or Cmd/Ctrl-click it in the form chart / waffle)"
                    >
                        {benched ? "On the bench ✓" : "Put on bench"}
                    </button>
                )
            }
        >
            <div className="match-window">
                <header className="match-window__header">
                    <div className="match-window__meta">
                        Gameweek {match.gameweek} · {formatKickoff(match.kickoff)}
                    </div>
                    <div className="match-window__scoreline">
                        <span className="match-window__team match-window__team--home">
                            <span className="match-window__team-name">{home.teamName}</span>
                            <img src={`/svg-logos/clubs/${home.teamName}.svg`} alt="" />
                        </span>
                        <span className="match-window__score">
                            {home.score} – {away.score}
                        </span>
                        <span className="match-window__team match-window__team--away">
                            <img src={`/svg-logos/clubs/${away.teamName}.svg`} alt="" />
                            <span className="match-window__team-name">{away.teamName}</span>
                        </span>
                    </div>
                    <div className="match-window__standing">
                        <span>{formatStanding(standing.home)}</span>
                        <span className="match-window__muted">position</span>
                        <span>{formatStanding(standing.away)}</span>
                    </div>
                    <div className="match-window__muted match-window__center">{standingCaption(match.gameweek)}</div>
                    {filter?.active && (
                        <div className="match-window__filter">
                            {!filter.passing.has(match.index) ? (
                                <span className="match-window__muted">This match doesn't pass the current filter.</span>
                            ) : filter.hasPlayerFilters ? (
                                <>
                                    <span>Meets the player filters:</span>
                                    {(filter.players.get(match.index) ?? []).map(performance => (
                                        <button
                                            key={performance.player.playerId}
                                            type="button"
                                            className="match-window__filter-player"
                                            onMouseEnter={() => setHighlightedPlayerId(performance.player.playerId)}
                                            onMouseLeave={() => setHighlightedPlayerId(null)}
                                            {...benchHandlers(
                                                () => openPlayer(performance.player.playerId),
                                                () => onTogglePlayerBench?.(performance.player.playerId)
                                            )}
                                        >
                                            {performance.player.name}
                                            {performance.player.rating !== null && ` · ${performance.player.rating.toFixed(1)}`}
                                        </button>
                                    ))}
                                </>
                            ) : (
                                <span>Passes the current match filters.</span>
                            )}
                        </div>
                    )}
                </header>

                <section className="match-window__section">
                    <div className="match-window__section-head">
                        <h3 className="match-window__section-title">Momentum</h3>
                        <span className="match-window__muted">which side was on top, minute by minute</span>
                    </div>
                    {data ? (
                        <>
                            <MomentumChart
                                momentum={data.momentum}
                                incidents={data.incidents}
                                shots={data.shots}
                                home={{ shortName: home.shortName, teamName: home.teamName, colour: colours.home }}
                                away={{ shortName: away.shortName, teamName: away.teamName, colour: colours.away }}
                                highlightedPlayerId={highlightedPlayerId}
                                onHoverPlayer={setHighlightedPlayerId}
                                onSelectPlayer={openPlayer}
                                onBenchPlayer={onTogglePlayerBench}
                            />
                            <div className="match-window__legend">
                                {eventKinds.map(kind => (
                                    <span key={kind}>
                                        <svg width={16} height={16} aria-hidden="true">
                                            <g transform="translate(8,8)">
                                                <EventIcon kind={kind} colour="#8a8984" />
                                            </g>
                                        </svg>
                                        {EVENT_LABEL[kind]}
                                    </span>
                                ))}
                                <span className="match-window__muted">×3 = three events close together · hover an icon for who and when</span>
                            </div>
                            {goalsInData !== goalsInScore && (
                                <p className="match-window__note">
                                    The event data for this match lists {goalsInData} goal{goalsInData === 1 ? "" : "s"}, while the
                                    final score has {goalsInScore}; the markers show what the event data contains.
                                </p>
                            )}
                        </>
                    ) : (
                        <p className="match-window__muted">Loading match data…</p>
                    )}
                </section>

                {data && (
                    <>
                        <section className="match-window__section">
                            <div className="match-window__section-head">
                                <h3 className="match-window__section-title">Shots</h3>
                                <span className="match-window__muted">where each shot crossed the goal line (seen from the shooter) and where it was taken from · drag on a pitch to select an area</span>
                            </div>
                            <ShotsSection
                                shots={data.shots}
                                home={{ side: "home", shortName: home.shortName, teamName: home.teamName }}
                                away={{ side: "away", shortName: away.shortName, teamName: away.teamName }}
                                highlightedPlayerId={highlightedPlayerId}
                                onHoverPlayer={setHighlightedPlayerId}
                                onSelectPlayer={openPlayer}
                                onBenchPlayer={onTogglePlayerBench}
                            />
                        </section>

                        <section className="match-window__section">
                            <div className="match-window__section-head">
                                <h3 className="match-window__section-title">Lineups</h3>
                                <span className="match-window__muted">
                                    {lineupMode === "formation" ? "starting XI in its formation" : "average position of the starting XI"}
                                </span>
                            </div>
                            <LineupPitches
                                key={match.index}
                                players={data.players}
                                incidents={data.incidents}
                                home={{ side: "home", shortName: home.shortName, teamName: home.teamName, colour: colours.home }}
                                away={{ side: "away", shortName: away.shortName, teamName: away.teamName, colour: colours.away }}
                                mode={lineupMode}
                                onModeChange={setLineupMode}
                                glyphs={glyphs}
                                highlightedPlayerId={highlightedPlayerId}
                                onHoverPlayer={setHighlightedPlayerId}
                                onSelectPlayer={openPlayer}
                                onBenchPlayer={onTogglePlayerBench}
                            />
                        </section>
                    </>
                )}
            </div>

            {data && selectedPlayer && (
                <PlayerWindow
                    player={selectedPlayer}
                    match={match}
                    teamName={selectedPlayer.teamSide === "home" ? home.teamName : away.teamName}
                    colour={selectedPlayer.teamSide === "home" ? colours.home : colours.away}
                    incidents={data.incidents}
                    shots={data.shots}
                    parentCrumbs={[
                        { label: "Overview", onSelect: onClose },
                        { label: title, onSelect: () => setSelectedPlayerId(null) },
                    ]}
                    onClose={() => setSelectedPlayerId(null)}
                    benched={isPlayerBenched?.(selectedPlayer.playerId) ?? false}
                    onToggleBench={onTogglePlayerBench && (() => onTogglePlayerBench(selectedPlayer.playerId))}
                />
            )}
        </PopupWindow>
    );
}
