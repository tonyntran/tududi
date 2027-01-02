import { captureTargetFor } from '../captureUi';

describe('captureTargetFor', () => {
    it.each(['/ideas', '/ideas/'])('starts on Idea on %s', (path) => {
        expect(captureTargetFor(path)).toBe('idea');
    });

    it.each(['/', '/inbox', '/today', '/notes', '/project/ideas', '/ideas-2'])(
        'starts on Inbox on %s',
        (path) => {
            expect(captureTargetFor(path)).toBe('inbox');
        }
    );
});
