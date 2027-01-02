import React from 'react';
import { SWRConfig } from 'swr';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import IdeasPage from '../IdeasPage';
import {
    convertIdea,
    deleteIdea,
    fetchIdeas,
    undoIdeaConversion,
    updateIdea,
} from '../../../utils/ideasService';
import { emitCaptureSaved } from '../../../utils/captureUi';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (
            key: string,
            fallback?: string,
            values?: Record<string, string | number>
        ) =>
            (fallback || key).replace(/\{\{(\w+)\}\}/g, (_, name) =>
                String(values?.[name] ?? '')
            ),
    }),
}));

const showSuccessToast = jest.fn();
const showErrorToast = jest.fn();
const showUndoToast = jest.fn();
jest.mock('../../Shared/ToastContext', () => ({
    useToast: () => ({ showSuccessToast, showErrorToast, showUndoToast }),
}));

let canCreateProjects = true;
jest.mock('../../../hooks/useCan', () => ({
    useCan: () => canCreateProjects,
}));

const setProjects = jest.fn();
jest.mock('../../../store/useStore', () => {
    const state = {
        projectsStore: { setProjects: (list: unknown) => setProjects(list) },
    };
    return {
        useStore: Object.assign(() => state, { getState: () => state }),
    };
});
jest.mock('../../../utils/projectsService', () => ({
    fetchProjects: jest.fn().mockResolvedValue([]),
}));
jest.mock('../../../utils/ideasService', () => ({
    convertIdea: jest.fn(),
    deleteIdea: jest.fn(),
    fetchIdeas: jest.fn(),
    undoIdeaConversion: jest.fn(),
    updateIdea: jest.fn(),
}));

// jsdom has no layout, so a drop is reported the way dnd-kit would
let drop: (event: unknown) => void;
jest.mock('@dnd-kit/core', () => ({
    ...jest.requireActual('@dnd-kit/core'),
    DndContext: ({
        children,
        onDragEnd,
    }: {
        children: React.ReactNode;
        onDragEnd: (event: unknown) => void;
    }) => {
        drop = onDragEnd;
        return <>{children}</>;
    },
    DragOverlay: () => null,
}));

const idea = (uid: string, status = 'new', extra = {}) => ({
    uid,
    title: `Idea ${uid}`,
    details: null,
    status,
    created_at: `2026-12-0${uid}T10:00:00.000Z`,
    updated_at: `2026-12-0${uid}T10:00:00.000Z`,
    ...extra,
});

const column = (status: string) =>
    within(screen.getByTestId(`idea-column-${status}`));
const openOptions = (uid: string) =>
    fireEvent.click(
        screen.getByRole('button', { name: `Options for Idea ${uid}` })
    );
const click = async (name: string) => {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name }));
    });
};
const undoLastToast = async () => {
    await act(async () => {
        showUndoToast.mock.calls[showUndoToast.mock.calls.length - 1][1]();
    });
};

const renderPage = async (ideas: unknown[]) => {
    (fetchIdeas as jest.Mock).mockResolvedValue(ideas);
    render(
        <SWRConfig value={{ provider: () => new Map() }}>
            <IdeasPage />
        </SWRConfig>
    );
    await screen.findByTestId('idea-column-new');
};

describe('IdeasPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        canCreateProjects = true;
        (updateIdea as jest.Mock).mockImplementation(async (uid, changes) => ({
            ...idea(uid),
            ...changes,
        }));
        (deleteIdea as jest.Mock).mockResolvedValue(undefined);
        (convertIdea as jest.Mock).mockResolvedValue(undefined);
        (undoIdeaConversion as jest.Mock).mockImplementation(async (uid) =>
            idea(uid)
        );
    });

    it('puts every idea in its column, with counts in the headings and tabs', async () => {
        await renderPage([idea('3'), idea('2', 'parked'), idea('1')]);

        expect(column('new').getAllByRole('listitem')).toHaveLength(2);
        expect(
            column('new').getByRole('heading', { level: 2 })
        ).toHaveTextContent('New2');
        expect(column('exploring').getByText('No ideas here.')).toBeVisible();
        expect(screen.getByTestId('idea-tab-parked')).toHaveTextContent(
            'Parked 1'
        );
    });

    it('shows title and details as text, never as markup', async () => {
        await renderPage([
            idea('1', 'new', {
                title: '<b>Bold</b>',
                details: '<img src=x onerror=alert(1)>\nsecond line',
            }),
        ]);

        expect(screen.getByText('<b>Bold</b>')).toBeInTheDocument();
        expect(document.querySelector('img')).toBeNull();
    });

    it('switches the column a phone shows', async () => {
        await renderPage([idea('1', 'parked')]);
        expect(screen.getByTestId('idea-column-parked')).toHaveClass('hidden');

        fireEvent.click(screen.getByTestId('idea-tab-parked'));

        expect(screen.getByTestId('idea-column-parked')).toHaveClass('block');
        expect(screen.getByTestId('idea-column-new')).toHaveClass('hidden');
    });

    it('moves an idea with a button and back with Undo', async () => {
        await renderPage([idea('1')]);
        openOptions('1');
        expect(
            screen.queryByRole('button', { name: 'Move to New' })
        ).toBeNull();

        await click('Move to Exploring');

        expect(updateIdea).toHaveBeenCalledWith('1', { status: 'exploring' });
        expect(column('exploring').getByText('Idea 1')).toBeInTheDocument();

        await undoLastToast();
        expect(updateIdea).toHaveBeenLastCalledWith('1', { status: 'new' });
        expect(column('new').getByText('Idea 1')).toBeInTheDocument();
        expect(showUndoToast).toHaveBeenCalledTimes(1);
    });

    it('moves an idea by drag and drop, and ignores a drop on its own column', async () => {
        await renderPage([idea('1')]);

        await act(async () => drop({ active: { id: '1' }, over: null }));
        await act(async () =>
            drop({ active: { id: '1' }, over: { id: 'new' } })
        );
        expect(updateIdea).not.toHaveBeenCalled();

        await act(async () =>
            drop({ active: { id: '1' }, over: { id: 'parked' } })
        );
        expect(updateIdea).toHaveBeenCalledWith('1', { status: 'parked' });
        expect(column('parked').getByText('Idea 1')).toBeInTheDocument();
    });

    it('puts the idea back when a move fails', async () => {
        (updateIdea as jest.Mock).mockRejectedValue(new Error('nope'));
        await renderPage([idea('1')]);
        openOptions('1');

        await click('Move to Parked');

        expect(column('new').getByText('Idea 1')).toBeInTheDocument();
        expect(showErrorToast).toHaveBeenCalledWith('Could not move the idea.');
    });

    it.each([
        ['project', 'Make it a project', '"Idea 1" is now a project.'],
        ['task', 'Make it a task', '"Idea 1" is now a task.'],
    ])(
        'makes an idea a %s and brings it back with Undo',
        async (type, button, message) => {
            await renderPage([idea('1')]);
            openOptions('1');

            await click(button);

            expect(convertIdea).toHaveBeenCalledWith('1', type);
            expect(screen.queryByText('Idea 1')).toBeNull();
            expect(showUndoToast).toHaveBeenCalledWith(
                message,
                expect.any(Function)
            );

            await undoLastToast();
            expect(undoIdeaConversion).toHaveBeenCalledWith('1');
            expect(column('new').getByText('Idea 1')).toBeInTheDocument();
        }
    );

    it('keeps the idea when the conversion fails', async () => {
        (convertIdea as jest.Mock).mockRejectedValue(new Error('nope'));
        await renderPage([idea('1')]);
        openOptions('1');

        await click('Make it a task');

        expect(column('new').getByText('Idea 1')).toBeInTheDocument();
        expect(showErrorToast).toHaveBeenCalledWith(
            'Could not convert it. The idea is still here.'
        );
        expect(showUndoToast).not.toHaveBeenCalled();
    });

    it('says so when Undo is refused because the task has changed', async () => {
        (undoIdeaConversion as jest.Mock).mockRejectedValue(
            Object.assign(new Error('conflict'), { status: 409 })
        );
        await renderPage([idea('1')]);
        openOptions('1');
        await click('Make it a task');

        await undoLastToast();

        expect(screen.queryByText('Idea 1')).toBeNull();
        expect(showErrorToast).toHaveBeenCalledWith(
            'It has changed since, so it was kept and the idea was not restored.'
        );
    });

    it('does not offer projects to someone who cannot create them', async () => {
        canCreateProjects = false;
        await renderPage([idea('1')]);
        openOptions('1');

        expect(
            screen.queryByRole('button', { name: 'Make it a project' })
        ).toBeNull();
        expect(
            screen.getByRole('button', { name: 'Make it a task' })
        ).toBeInTheDocument();
    });

    it('edits the title and details', async () => {
        await renderPage([idea('1')]);
        openOptions('1');
        await click('Edit');

        fireEvent.change(screen.getByLabelText('Title'), {
            target: { value: 'Better title' },
        });
        fireEvent.change(screen.getByLabelText('Details'), {
            target: { value: 'More' },
        });
        await act(async () => {
            fireEvent.click(screen.getByTestId('idea-save-button'));
        });

        expect(updateIdea).toHaveBeenCalledWith('1', {
            title: 'Better title',
            details: 'More',
        });
        expect(column('new').getByText('Better title')).toBeInTheDocument();
    });

    it('deletes only after the confirmation', async () => {
        await renderPage([idea('1')]);
        openOptions('1');
        await click('Delete');
        expect(deleteIdea).not.toHaveBeenCalled();

        await act(async () => {
            fireEvent.click(screen.getByTestId('confirm-dialog-confirm'));
        });

        expect(deleteIdea).toHaveBeenCalledWith('1');
        expect(screen.queryByText('Idea 1')).toBeNull();
    });

    it('shows an idea saved in the Add box, on the New tab', async () => {
        await renderPage([]);
        fireEvent.click(screen.getByTestId('idea-tab-parked'));
        (fetchIdeas as jest.Mock).mockResolvedValue([idea('1')]);

        act(() =>
            emitCaptureSaved({
                scope: null,
                items: [{ target: 'idea', uid: '1', title: 'Idea 1' }],
                undone: false,
            })
        );

        await waitFor(() =>
            expect(column('new').getByText('Idea 1')).toBeInTheDocument()
        );
        expect(screen.getByTestId('idea-column-new')).toHaveClass('block');
    });
});
