import React, { useId } from 'react';
import { PRODUCT_NAME } from '../../../backend/config/product';

interface ProductLogoProps {
    // The text size sets the size of the whole logo.
    className?: string;
    markOnly?: boolean;
}

// The house with the check cut out of it, and the product name beside it.
// public/favicon.svg draws the same mark.
const ProductLogo: React.FC<ProductLogoProps> = ({
    className = '',
    markOnly = false,
}) => {
    const cutoutId = useId();
    return (
        <span
            role="img"
            aria-label={PRODUCT_NAME}
            className={`inline-flex items-center gap-[0.42em] whitespace-nowrap font-bold leading-none tracking-tight text-gray-900 dark:text-white ${className}`}
        >
            <svg
                viewBox="0 0 64 64"
                aria-hidden="true"
                className="h-[1.42em] w-[1.42em] flex-shrink-0 text-[#2563eb] dark:text-[#7aa5ff]"
            >
                <mask id={cutoutId}>
                    <path fill="#fff" d="M0 0h64v64H0z" />
                    <path
                        d="m20 37 9 9 16-18"
                        fill="none"
                        stroke="#000"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </mask>
                <path
                    d="M32 9 55 29V54H9V29Z"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeWidth="7"
                    strokeLinejoin="round"
                    mask={`url(#${cutoutId})`}
                />
            </svg>
            {!markOnly && PRODUCT_NAME}
        </span>
    );
};

export default ProductLogo;
