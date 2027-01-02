export const IDEA_STATUSES = ['new', 'exploring', 'parked'] as const;

// The column an idea sits in on the board
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export type IdeaConversion = 'project' | 'task';

export interface Idea {
    uid: string;
    title: string;
    details: string | null;
    status: IdeaStatus;
    created_at: string;
    updated_at: string;
}
