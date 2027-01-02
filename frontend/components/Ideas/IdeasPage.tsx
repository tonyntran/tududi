import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';
import {
    DndContext,
    DragEndEvent,
    DragOverlay,
    MouseSensor,
    pointerWithin,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { Idea, IdeaConversion, IdeaStatus } from '../../entities/Idea';
import {
    convertIdea,
    deleteIdea,
    fetchIdeas,
    undoIdeaConversion,
    updateIdea,
} from '../../utils/ideasService';
import { fetchProjects } from '../../utils/projectsService';
import { isAuthError, OfflineQueuedError } from '../../utils/authUtils';
import { onCaptureSaved, openCapture } from '../../utils/captureUi';
import { useStore } from '../../store/useStore';
import ConfirmDialog from '../Shared/ConfirmDialog';
import NewItemButton from '../Shared/NewItemButton';
import { useToast } from '../Shared/ToastContext';
import IdeaCard, { IdeaDragCard } from './IdeaCard';
import IdeaPanel from './IdeaPanel';
import { IDEA_COLUMNS } from './ideaColumns';

const newestFirst = (a: Idea, b: Idea) =>
    b.created_at.localeCompare(a.created_at);

const IdeaColumn: React.FC<{
    column: (typeof IDEA_COLUMNS)[number];
    count: number;
    // The one column a phone shows
    isActiveTab: boolean;
    children: React.ReactNode;
}> = ({ column, count, isActiveTab, children }) => {
    const { t } = useTranslation();
    const { setNodeRef, isOver } = useDroppable({ id: column.id });
    return (
        <section
            ref={setNodeRef}
            aria-labelledby={`idea-column-${column.id}`}
            data-testid={`idea-column-${column.id}`}
            className={`${isActiveTab ? 'block' : 'hidden'} md:block min-w-0 md:rounded-xl md:p-2 md:min-h-[16rem] ${column.surface} ${
                isOver ? 'md:ring-2 md:ring-inset md:ring-blue-500' : ''
            }`}
        >
            <h2
                id={`idea-column-${column.id}`}
                className={`hidden md:flex justify-between px-1 pb-2 pt-0.5 text-sm font-semibold ${column.heading}`}
            >
                <span>{t(`ideas.columns.${column.id}`, column.label)}</span>
                <span className="tabular-nums">{count}</span>
            </h2>
            {count > 0 ? (
                <ul className="space-y-2">{children}</ul>
            ) : (
                <p className="px-1 py-1.5 text-[13px] text-gray-500 dark:text-gray-400">
                    {t('ideas.empty', 'No ideas here.')}
                </p>
            )}
        </section>
    );
};

const IdeasPage: React.FC = () => {
    const { t } = useTranslation();
    const { showSuccessToast, showErrorToast, showUndoToast } = useToast();
    // The cache outlives the page, so Undo in a toast still lands on the board
    // after leaving it and coming back.
    const {
        data: ideas,
        error: loadError,
        mutate,
    } = useSWR('ideas', fetchIdeas);
    const change = (update: (list: Idea[]) => Idea[]) =>
        void mutate((list) => list && update(list), { revalidate: false });
    const [tab, setTab] = useState<IdeaStatus>('new');
    const [draggingUid, setDraggingUid] = useState<string | null>(null);
    const [editing, setEditing] = useState<Idea | null>(null);
    const [deleting, setDeleting] = useState<Idea | null>(null);
    // Mouse only: on a touch screen a drag would fight with scrolling.
    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } })
    );

    useEffect(
        () =>
            onCaptureSaved(({ items, undone }) => {
                if (!items.some((item) => item.target === 'idea')) return;
                if (!undone) setTab('new');
                void mutate();
            }),
        [mutate]
    );

    const replace = (idea: Idea) =>
        change((list) =>
            list.map((entry) => (entry.uid === idea.uid ? idea : entry))
        );
    const remove = (uid: string) =>
        change((list) => list.filter((entry) => entry.uid !== uid));
    const putBack = (idea: Idea) =>
        change((list) =>
            [...list.filter((entry) => entry.uid !== idea.uid), idea].sort(
                newestFirst
            )
        );

    // The board already shows the change, so one queued offline only needs
    // saying; any other failure takes it back.
    const handleFailure = (
        error: unknown,
        message: string,
        revert: () => void
    ) => {
        if (error instanceof OfflineQueuedError) {
            showSuccessToast(
                t(
                    'inbox.itemQueuedOffline',
                    "Saved offline. It'll sync automatically once you're back online."
                )
            );
            return;
        }
        revert();
        if (!isAuthError(error)) showErrorToast(message);
    };

    const refreshProjects = async (type: IdeaConversion) => {
        if (type !== 'project') return;
        try {
            useStore
                .getState()
                .projectsStore.setProjects(await fetchProjects());
        } catch (error) {
            console.error('Failed to refresh projects:', error);
        }
    };

    const move = async (idea: Idea, status: IdeaStatus, undoable = true) => {
        if (idea.status === status) return;
        const moved = { ...idea, status };
        replace(moved);
        try {
            replace(await updateIdea(idea.uid, { status }));
        } catch (error) {
            handleFailure(
                error,
                t('ideas.moveError', 'Could not move the idea.'),
                () => replace(idea)
            );
            return;
        }
        if (undoable) {
            showUndoToast(
                t('ideas.moved', 'Moved "{{title}}" to {{column}}.', {
                    title: idea.title,
                    column: t(
                        `ideas.columns.${status}`,
                        IDEA_COLUMNS.find(({ id }) => id === status)!.label
                    ),
                }),
                () => void move(moved, idea.status, false)
            );
        }
    };

    const undoConvert = async (idea: Idea, type: IdeaConversion) => {
        try {
            putBack(await undoIdeaConversion(idea.uid));
            await refreshProjects(type);
        } catch (error) {
            handleFailure(
                error,
                (error as { status?: number }).status === 409
                    ? t(
                          'ideas.undoChanged',
                          'It has changed since, so it was kept and the idea was not restored.'
                      )
                    : t('ideas.undoError', 'Could not undo. Try again.'),
                () => undefined
            );
        }
    };

    const convert = async (idea: Idea, type: IdeaConversion) => {
        remove(idea.uid);
        try {
            await convertIdea(idea.uid, type);
            remove(idea.uid);
        } catch (error) {
            handleFailure(
                error,
                t(
                    'ideas.convertError',
                    'Could not convert it. The idea is still here.'
                ),
                () => putBack(idea)
            );
            return;
        }
        showUndoToast(
            type === 'project'
                ? t('ideas.nowProject', '"{{title}}" is now a project.', {
                      title: idea.title,
                  })
                : t('ideas.nowTask', '"{{title}}" is now a task.', {
                      title: idea.title,
                  }),
            () => void undoConvert(idea, type)
        );
        await refreshProjects(type);
    };

    const save = async (
        idea: Idea,
        changes: { title: string; details: string }
    ) => {
        try {
            replace(await updateIdea(idea.uid, changes));
        } catch (error) {
            if (!(error instanceof OfflineQueuedError)) throw error;
            handleFailure(error, '', () => undefined);
            replace({ ...idea, ...changes });
        }
    };

    const confirmDelete = async (idea: Idea) => {
        setDeleting(null);
        remove(idea.uid);
        try {
            await deleteIdea(idea.uid);
            remove(idea.uid);
            showSuccessToast(t('ideas.deleted', 'Idea deleted.'));
        } catch (error) {
            handleFailure(
                error,
                t('ideas.deleteError', 'Could not delete the idea.'),
                () => putBack(idea)
            );
        }
    };

    const handleDragEnd = ({ active, over }: DragEndEvent) => {
        setDraggingUid(null);
        const idea = ideas?.find((entry) => entry.uid === active.id);
        if (idea && over) void move(idea, over.id as IdeaStatus);
    };

    const inColumn = (status: IdeaStatus) =>
        (ideas ?? []).filter((idea) => idea.status === status);
    const dragging = ideas?.find((idea) => idea.uid === draggingUid);

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 lg:pb-8">
            <header className="flex items-center justify-between gap-3 pt-4 pb-5">
                <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                    {t('ideas.title', 'Ideas')}
                </h1>
                {/* Smaller screens have the floating Add button */}
                <div className="hidden lg:block">
                    <NewItemButton
                        label={t('ideas.add', 'Add idea')}
                        onClick={() => openCapture('idea')}
                        testId="idea-add-button"
                    />
                </div>
            </header>

            {loadError && !ideas && !isAuthError(loadError) && (
                <p
                    role="alert"
                    className="text-sm text-red-600 dark:text-red-400"
                >
                    {t('ideas.loadError', 'Could not load your ideas.')}{' '}
                    <button
                        type="button"
                        onClick={() => void mutate()}
                        className="underline"
                    >
                        {t('common.retry', 'Retry')}
                    </button>
                </p>
            )}

            {ideas && (
                <DndContext
                    sensors={sensors}
                    collisionDetection={pointerWithin}
                    onDragStart={({ active }) =>
                        setDraggingUid(String(active.id))
                    }
                    onDragCancel={() => setDraggingUid(null)}
                    onDragEnd={handleDragEnd}
                >
                    <div
                        role="group"
                        aria-label={t('ideas.columnsLabel', 'Columns')}
                        className="md:hidden grid grid-cols-3 gap-0.5 rounded-lg bg-gray-200 dark:bg-black/30 p-0.5 mb-3"
                    >
                        {IDEA_COLUMNS.map(({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                aria-pressed={tab === id}
                                data-testid={`idea-tab-${id}`}
                                onClick={() => setTab(id)}
                                className={`min-w-0 rounded-md px-1 py-2.5 text-[13px] break-words focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                                    tab === id
                                        ? 'bg-white dark:bg-gray-700 font-semibold text-gray-900 dark:text-white'
                                        : 'text-gray-600 dark:text-gray-400'
                                }`}
                            >
                                {t(`ideas.columns.${id}`, label)}{' '}
                                <span className="tabular-nums">
                                    {inColumn(id).length}
                                </span>
                            </button>
                        ))}
                    </div>
                    <div className="md:grid md:grid-cols-3 md:gap-3 md:items-start">
                        {IDEA_COLUMNS.map((column) => (
                            <IdeaColumn
                                key={column.id}
                                column={column}
                                count={inColumn(column.id).length}
                                isActiveTab={tab === column.id}
                            >
                                {inColumn(column.id).map((idea) => (
                                    <IdeaCard
                                        key={idea.uid}
                                        idea={idea}
                                        onMove={move}
                                        onConvert={convert}
                                        onEdit={setEditing}
                                        onDelete={setDeleting}
                                    />
                                ))}
                            </IdeaColumn>
                        ))}
                    </div>
                    <DragOverlay dropAnimation={null}>
                        {dragging && <IdeaDragCard idea={dragging} />}
                    </DragOverlay>
                </DndContext>
            )}

            {editing && (
                <IdeaPanel
                    idea={editing}
                    onClose={() => setEditing(null)}
                    onSave={save}
                />
            )}
            {deleting && (
                <ConfirmDialog
                    title={t('ideas.deleteTitle', 'Delete idea')}
                    message={t(
                        'ideas.deleteConfirm',
                        'Are you sure you want to delete "{{title}}"?',
                        { title: deleting.title }
                    )}
                    onConfirm={() => void confirmDelete(deleting)}
                    onCancel={() => setDeleting(null)}
                />
            )}
        </div>
    );
};

export default IdeasPage;
