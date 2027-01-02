const fs = require('fs');
const path = require('path');
const { PRODUCT_NAME, withProductName } = require('../../../config/product');

const publicFile = (name) =>
    fs.readFileSync(path.join(__dirname, '../../../../public', name), 'utf8');

describe('withProductName', () => {
    it('swaps the name wherever a sentence uses it', () => {
        expect(withProductName('Welcome to tududi!\n\nYour Tududi inbox')).toBe(
            `Welcome to ${PRODUCT_NAME}!\n\nYour ${PRODUCT_NAME} inbox`
        );
        expect(withProductName('Dein tududi-Konto (Tududi).')).toBe(
            `Dein ${PRODUCT_NAME}-Konto (${PRODUCT_NAME}).`
        );
        expect(withProductName('あなたのtududiの受信箱')).toBe(
            `あなたの${PRODUCT_NAME}の受信箱`
        );
    });

    it.each([
        'https://app.tududi.com/notes/abc123',
        'https://github.com/chrisvel/tududi',
        'demo@tududi.com',
        'X-Tududi-Signature and X-Tududi-Timestamp.',
        'Set TUDUDI_SESSION_SECRET on the server',
        'Choose a plan for tududi Cloud',
    ])('leaves %s alone', (text) => {
        expect(withProductName(text)).toBe(text);
    });

    it('walks a catalog and leaves the kept keys alone', () => {
        const catalog = {
            about: { thanks: 'Thank you for using tududi' },
            push: { ask: 'Allow tududi', tips: ['Open tududi'] },
            starter: { video: 'A tour of tududi', kicker: 'tududi' },
        };
        expect(withProductName(catalog, ['about', 'starter.video'])).toEqual({
            about: { thanks: 'Thank you for using tududi' },
            push: {
                ask: `Allow ${PRODUCT_NAME}`,
                tips: [`Open ${PRODUCT_NAME}`],
            },
            starter: { video: 'A tour of tududi', kicker: PRODUCT_NAME },
        });
    });
});

describe('the static files that repeat the name', () => {
    it('use the product name', () => {
        const manifest = JSON.parse(publicFile('manifest.json'));
        expect(manifest.name).toBe(PRODUCT_NAME);
        expect(manifest.short_name).toBe(PRODUCT_NAME);
        expect(publicFile('index.html')).toContain(
            `<title>${PRODUCT_NAME}</title>`
        );
        expect(publicFile('sw.js')).toContain(
            `payload.title || '${PRODUCT_NAME}'`
        );
    });

    it('keep the installed app the same app', () => {
        const manifest = JSON.parse(publicFile('manifest.json'));
        expect(manifest).toMatchObject({
            id: '/',
            start_url: '/',
            scope: '/',
        });
    });
});
