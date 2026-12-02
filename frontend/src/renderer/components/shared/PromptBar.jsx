import React from 'react';
import { ArrowUp, Square } from 'lucide-react';
import './PromptBar.css';

export default function PromptBar({ value, onChange, onSend, placeholder, inputRef, attachments, children, busy = false, onStop }) {
    function handleSubmit(event) {
        event.preventDefault();
        if (busy) return;
        const text = value.trim();
        if (text) onSend(text);
    }

    return (
        <form className="cortex-prompt" onSubmit={handleSubmit}>
            {attachments}
            <textarea
                ref={inputRef}
                className="cortex-prompt__input"
                rows={1}
                aria-label="Prompt"
                placeholder={placeholder}
                value={value}
                onChange={event => onChange(event.target.value)}
                onKeyDown={event => {
                    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    event.currentTarget.form.requestSubmit();
                }}
            />
            <div className="cortex-prompt__toolbar">
                {children}
                <button
                    type={busy ? 'button' : 'submit'}
                    className="cortex-prompt__send"
                    aria-label={busy ? 'Stop search' : 'Send prompt'}
                    disabled={busy ? !onStop : !value.trim()}
                    onClick={busy ? onStop : undefined}
                >
                    <ArrowUp aria-hidden="true" className={busy ? 'cortex-prompt__glyph is-hidden' : 'cortex-prompt__glyph'} size={17} strokeWidth={2.5} />
                    <Square aria-hidden="true" className={busy ? 'cortex-prompt__glyph' : 'cortex-prompt__glyph is-hidden'} size={12} fill="currentColor" />
                </button>
            </div>
        </form>
    );
}
