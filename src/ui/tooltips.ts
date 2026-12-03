import type { ContainerArgs, Element } from '@playcanvas/pcui';
import { Container, Label } from '@playcanvas/pcui';

type Direction = 'left' | 'right' | 'top' | 'bottom';

// Tooltip text may be a static string or a resolver. A resolver is evaluated
// each time the tooltip is shown, so localized tooltips always reflect the
// current language without any language-change listener.
type TooltipText = string | (() => string);

class Tooltips extends Container {
    register: (target: Element | HTMLElement, text: TooltipText, direction?: Direction) => void;
    unregister: (target: Element | HTMLElement) => void;
    // hide the tooltip now, for a control that opens something where it shows
    hide: () => void;
    destroy: () => void;

    constructor(args: ContainerArgs = {}) {
        args = {
            ...args,
            class: 'tooltips',
            hidden: true
        };

        super(args);

        // a tooltip is one line, or a name line over a description when its
        // text holds a newline
        const title = new Label({
            class: 'tooltips-title'
        });

        const text = new Label({
            class: 'tooltips-content'
        });

        this.append(title);
        this.append(text);

        const targets = new Map<Element | HTMLElement, { dom: HTMLElement; enter: () => void; leave: () => void }>();
        const style = this.dom.style;
        let timer = 0;

        this.hide = () => {
            if (timer >= 0) {
                clearTimeout(timer);
                timer = -1;
            }
            style.display = 'none';
        };

        this.register = (target: Element | HTMLElement, textString: TooltipText, direction: Direction = 'bottom') => {
            const dom = target instanceof HTMLElement ? target : target.dom;
            const activate = () => {
                // the target may have been destroyed while the show timer ran
                if (!(target instanceof HTMLElement ? target.isConnected : target.dom)) {
                    return;
                }
                const rect = dom.getBoundingClientRect();
                const midx = Math.floor((rect.left + rect.right) * 0.5);
                const midy = Math.floor((rect.top + rect.bottom) * 0.5);

                switch (direction) {
                    case 'left':
                        style.left = `${rect.left}px`;
                        style.top = `${midy}px`;
                        style.transform = 'translate(calc(-100% - 10px), -50%)';
                        break;
                    case 'right':
                        style.left = `${rect.right}px`;
                        style.top = `${midy}px`;
                        style.transform = 'translate(10px, -50%)';
                        break;
                    case 'top':
                        style.left = `${midx}px`;
                        style.top = `${rect.top}px`;
                        style.transform = 'translate(-50%, calc(-100% - 10px))';
                        break;
                    case 'bottom':
                        style.left = `${midx}px`;
                        style.top = `${rect.bottom}px`;
                        style.transform = 'translate(-50%, 10px)';
                        break;
                }

                const full = typeof textString === 'function' ? textString() : textString;
                const newline = full.indexOf('\n');
                title.hidden = newline === -1;
                title.text = newline === -1 ? '' : full.slice(0, newline);
                text.text = newline === -1 ? full : full.slice(newline + 1);
                // inline-block so max-width / wrapping in SCSS apply (inline
                // would stay one long line).
                style.display = 'inline-block';

                // clamp to viewport so tooltip doesn't go off-screen
                const tooltipRect = this.dom.getBoundingClientRect();
                if (tooltipRect.left < 0) {
                    style.left = `${parseFloat(style.left) - tooltipRect.left}px`;
                } else if (tooltipRect.right > window.innerWidth) {
                    style.left = `${parseFloat(style.left) - (tooltipRect.right - window.innerWidth)}px`;
                }

                if (direction === 'bottom' && tooltipRect.bottom > window.innerHeight) {
                    style.top = `${rect.top}px`;
                    style.transform = 'translate(-50%, calc(-100% - 10px))';
                } else if (direction === 'top' && tooltipRect.top < 0) {
                    style.top = `${rect.bottom}px`;
                    style.transform = 'translate(-50%, 10px)';
                }
            };

            const startTimer = (fn: () => void) => {
                timer = window.setTimeout(() => {
                    fn();
                    timer = -1;
                }, 250);
            };

            const cancelTimer = () => {
                if (timer >= 0) {
                    clearTimeout(timer);
                    timer = -1;
                }
            };

            const enter = () => {
                cancelTimer();

                if (style.display === 'inline-block') {
                    activate();
                } else {
                    startTimer(() => activate());
                }
            };

            const leave = () => {
                cancelTimer();

                if (style.display === 'inline-block') {
                    startTimer(() => {
                        style.display = 'none';
                    });
                }
            };

            dom.addEventListener('pointerenter', enter);
            dom.addEventListener('pointerleave', leave);

            if (!(target instanceof HTMLElement)) {
                target.on('destroy', () => {
                    this.unregister(target);
                });
            }

            // keep our own dom reference: pcui nulls target.dom before firing
            // 'destroy', so unregister cannot read it from the target
            targets.set(target, { dom, enter, leave });
        };

        this.unregister = (target: Element | HTMLElement) => {
            const value = targets.get(target);
            if (value) {
                value.dom.removeEventListener('pointerenter', value.enter);
                value.dom.removeEventListener('pointerleave', value.leave);
                targets.delete(target);
                this.hide();
            }
        };

        this.destroy = () => {
            for (const target of targets.keys()) {
                this.unregister(target);
            }
        };
    }
}

export { Tooltips };
