import { IdeaStatus } from '../../entities/Idea';

interface IdeaColumn {
    id: IdeaStatus;
    label: string;
    surface: string;
    heading: string;
}

export const IDEA_COLUMNS: IdeaColumn[] = [
    {
        id: 'new',
        label: 'New',
        surface: 'md:bg-gray-200/60 md:dark:bg-gray-700/40',
        heading: 'text-gray-700 dark:text-gray-300',
    },
    {
        id: 'exploring',
        label: 'Exploring',
        surface: 'md:bg-blue-100/60 md:dark:bg-blue-900/20',
        heading: 'text-blue-700 dark:text-blue-300',
    },
    {
        id: 'parked',
        label: 'Parked',
        surface: 'md:bg-yellow-100/60 md:dark:bg-yellow-900/20',
        heading: 'text-yellow-800 dark:text-yellow-300',
    },
];
