// Modified by quahogjamalain (2026) - Ctrl+Y is redo.
// Original work: Lopaka, licensed under the Apache License, Version 2.0.
import {Keys} from '../../core/keys.enum';
import {AbstractEditorPlugin} from './abstract-editor.plugin';

export class HistoryPlugin extends AbstractEditorPlugin {
    onKeyDown(key: Keys, event: KeyboardEvent): void {
        const {history} = this.session;
        if ((event.ctrlKey || event.metaKey) && [Keys.KeyZ, Keys.KeyY].includes(key)) {
            if (event.shiftKey || key === Keys.KeyY) {
                history.redo();
            } else {
                history.undo();
            }
        }
    }
}
