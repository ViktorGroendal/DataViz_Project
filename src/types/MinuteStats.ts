export interface MinuteStats {
    minute: number;
    addedTime: number;
    goals: number;
    shots: number;
    xG: number;
}

export interface FullMinuteStats {
    rows: MinuteStats[];
}