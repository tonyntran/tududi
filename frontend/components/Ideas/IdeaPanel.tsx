import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import EntitySidePanel from '../SidePanel/EntitySidePanel';
import {
    SidePanelField,
    sidePanelInputClass,
} from '../SidePanel/SidePanelParts';
import { Idea } from '../../entities/Idea';

interface IdeaPanelProps {
    idea: Idea;
    onClose: () => void;
    onSave: (
        idea: Idea,
        changes: { title: string; details: string }
    ) => Promise<void>;
}

const IdeaPanel: React.FC<IdeaPanelProps> = ({ idea, onClose, onSave }) => {
    const { t } = useTranslation();
    const [title, setTitle] = useState(idea.title);
    const [details, setDetails] = useState(idea.details ?? '');
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async () => {
        if (!title.trim()) {
            setError(t('ideas.titleRequired', 'An idea needs a title.'));
            return;
        }
        setIsSubmitting(true);
        setError(null);
        try {
            await onSave(idea, { title, details });
            onClose();
        } catch {
            setError(t('ideas.saveError', 'Could not save the idea.'));
            setIsSubmitting(false);
        }
    };

    return (
        <EntitySidePanel
            isOpen
            onClose={onClose}
            eyebrow={t('ideas.title', 'Ideas')}
            title={title || t('ideas.editIdea', 'Edit idea')}
            submitLabel={t('common.save', 'Save')}
            submitTestId="idea-save-button"
            isSubmitting={isSubmitting}
            isDirty={title !== idea.title || details !== (idea.details ?? '')}
            error={error}
            onSubmit={handleSubmit}
            testId="idea-panel"
        >
            <SidePanelField
                label={t('ideas.titleLabel', 'Title')}
                htmlFor="ideaTitle"
            >
                <input
                    id="ideaTitle"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={sidePanelInputClass}
                />
            </SidePanelField>
            <SidePanelField
                label={t('ideas.detailsLabel', 'Details')}
                htmlFor="ideaDetails"
            >
                <textarea
                    id="ideaDetails"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    className={sidePanelInputClass}
                    rows={8}
                />
            </SidePanelField>
        </EntitySidePanel>
    );
};

export default IdeaPanel;
