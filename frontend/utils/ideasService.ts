import { Idea, IdeaConversion } from '../entities/Idea';
import { handleAuthResponse, getPostHeadersWithCsrf } from './authUtils';
import { getApiPath } from '../config/paths';

const send = async (
    method: 'POST' | 'PATCH' | 'DELETE',
    path: string,
    errorMessage: string,
    body?: unknown
): Promise<Response> => {
    const response = await fetch(getApiPath(path), {
        method,
        credentials: 'include',
        headers: await getPostHeadersWithCsrf(),
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return handleAuthResponse(response, errorMessage);
};

export const fetchIdeas = async (): Promise<Idea[]> => {
    const response = await fetch(getApiPath('ideas'), {
        credentials: 'include',
        headers: { Accept: 'application/json' },
    });
    await handleAuthResponse(response, 'Failed to load ideas.');
    return (await response.json()).ideas;
};

export const createIdea = async (data: {
    title: string;
    details?: string;
}): Promise<Idea> =>
    (await send('POST', 'idea', 'Failed to save idea.', data)).json();

export const updateIdea = async (
    uid: string,
    data: Partial<Pick<Idea, 'title' | 'details' | 'status'>>
): Promise<Idea> =>
    (await send('PATCH', `idea/${uid}`, 'Failed to update idea.', data)).json();

export const deleteIdea = async (uid: string): Promise<void> => {
    await send('DELETE', `idea/${uid}`, 'Failed to delete idea.');
};

export const convertIdea = async (
    uid: string,
    type: IdeaConversion
): Promise<void> => {
    await send('POST', `idea/${uid}/convert`, 'Failed to convert idea.', {
        type,
    });
};

export const undoIdeaConversion = async (uid: string): Promise<Idea> =>
    (
        await send(
            'POST',
            `idea/${uid}/undo-conversion`,
            'Failed to undo the conversion.'
        )
    ).json();
