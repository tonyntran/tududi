import { PRODUCT_NAME } from '../../backend/config/product';

// The real i18n setup, without the locale files it would fetch.
jest.unmock('../i18n');
global.fetch = jest.fn(() => Promise.reject(new Error('offline')));

import i18n from '../i18n';

describe('product name in translations', () => {
    it('is swapped into every bundle that reaches the store', () => {
        i18n.addResourceBundle('en', 'translation', {
            push: { ask: 'Allow tududi' },
            about: { appreciation: 'Thank you for using tududi!' },
        });

        expect(i18n.t('push.ask')).toBe(`Allow ${PRODUCT_NAME}`);
        expect(i18n.t('about.appreciation')).toBe(
            'Thank you for using tududi!'
        );
    });

    it('leaves what people typed alone', () => {
        i18n.addResourceBundle('en', 'translation', {
            remove: 'Remove {{name}} from tududi?',
        });

        expect(i18n.t('remove', { name: 'tududi plans' })).toBe(
            `Remove tududi plans from ${PRODUCT_NAME}?`
        );
    });
});
