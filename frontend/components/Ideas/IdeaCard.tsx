import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDraggable } from '@dnd-kit/core';
import { ChevronDownIcon } from '@heroicons/react/24/outline';
import { Idea, IdeaConversion, IdeaStatus } from '../../entities/Idea';
import { useCan } from '../../hooks/useCan';
import { IDEA_COLUMNS } from './ideaColumns';

const BUTTON =
    'rounded-md px-2.5 py-2 md:py-1 text-[13px] md:text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';
const PRIMARY = `${BUTTON} font-semibold bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-900/50 dark:text-blue-200 dark:hover:bg-blue-900/80`;
const PLAIN = `${BUTTON} bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600`;
const DANGER = `${BUTTON} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20`;

const CARD =
    'rounded-lg bg-white dark:bg-gray-900 p-3 shadow-sm md:cursor-grab';

const IdeaText: React.FC<{ idea: Idea; full?: boolean }> = ({ idea, full }) => (
    <>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 break-words">
            {idea.title}
        </h3>
        {idea.details && (
            <p
                className={`mt-1 text-[13px] text-gray-600 dark:text-gray-300 whitespace-pre-line break-words ${
                    full ? '' : 'line-clamp-6'
                }`}
            >
                {idea.details}
            </p>
        )}
    </>
);

// The copy under the pointer while a card is dragged
export const IdeaDragCard: React.FC<{ idea: Idea }> = ({ idea }) => (
    <div className={`${CARD} cursor-grabbing shadow-lg`}>
        <IdeaText idea={idea} />
    </div>
);

interface IdeaCardProps {
    idea: Idea;
    onMove: (idea: Idea, status: IdeaStatus) => void;
    onConvert: (idea: Idea, type: IdeaConversion) => void;
    onEdit: (idea: Idea) => void;
    onDelete: (idea: Idea) => void;
}

const IdeaCard: React.FC<IdeaCardProps> = ({
    idea,
    onMove,
    onConvert,
    onEdit,
    onDelete,
}) => {
    const { t } = useTranslation();
    const canCreateProjects = useCan('create_projects');
    const [open, setOpen] = useState(false);
    // The buttons under Options do the same for touch and keyboard, so the
    // card itself takes no focus and no dnd-kit role.
    const { listeners, setNodeRef, isDragging } = useDraggable({
        id: idea.uid,
    });
    const optionsId = `idea-options-${idea.uid}`;

    return (
        <li
            ref={setNodeRef}
            {...listeners}
            data-testid={`idea-card-${idea.uid}`}
            className={`${CARD} ${isDragging ? 'opacity-40' : ''}`}
        >
            <IdeaText idea={idea} full={open} />
            <button
                type="button"
                aria-expanded={open}
                aria-controls={optionsId}
                aria-label={t('ideas.optionsFor', 'Options for {{title}}', {
                    title: idea.title,
                })}
                onClick={() => setOpen((value) => !value)}
                className="mt-1 -ml-1 inline-flex items-center gap-1 rounded px-1 py-2 md:py-0.5 text-[13px] md:text-xs font-semibold text-blue-700 dark:text-blue-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
                {t('ideas.options', 'Options')}
                <ChevronDownIcon
                    className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                />
            </button>
            {open && (
                <div id={optionsId} className="mt-2 flex flex-wrap gap-1.5">
                    {canCreateProjects && (
                        <button
                            type="button"
                            className={PRIMARY}
                            onClick={() => onConvert(idea, 'project')}
                        >
                            {t('ideas.makeProject', 'Make it a project')}
                        </button>
                    )}
                    <button
                        type="button"
                        className={PRIMARY}
                        onClick={() => onConvert(idea, 'task')}
                    >
                        {t('ideas.makeTask', 'Make it a task')}
                    </button>
                    {IDEA_COLUMNS.filter(({ id }) => id !== idea.status).map(
                        ({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                className={PLAIN}
                                onClick={() => onMove(idea, id)}
                            >
                                {t('ideas.moveTo', 'Move to {{column}}', {
                                    column: t(`ideas.columns.${id}`, label),
                                })}
                            </button>
                        )
                    )}
                    <button
                        type="button"
                        className={PLAIN}
                        onClick={() => onEdit(idea)}
                    >
                        {t('common.edit', 'Edit')}
                    </button>
                    <button
                        type="button"
                        className={DANGER}
                        onClick={() => onDelete(idea)}
                    >
                        {t('common.delete', 'Delete')}
                    </button>
                </div>
            )}
        </li>
    );
};

export default IdeaCard;
