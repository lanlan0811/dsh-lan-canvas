/** 共享的 SVG 图标与样式；所有颜色走宿主主题 token（--dsw-alias-*）。 */
import * as React from 'react'

/** 插件自有样式；随组件挂载，卸载即移除。 */
export const CSS = `
.dshc-wrap{position:relative;display:inline-flex;flex:none}
.dshc-chip{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1;cursor:pointer;white-space:nowrap}
.dshc-chip:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dshc-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshc-chip[data-active="true"]{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.dshc-menu{position:absolute;bottom:calc(100% + 6px);left:0;z-index:40;width:290px;max-height:min(340px, 60vh);overflow:auto;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 10px 28px rgba(0,0,0,.22);font-size:12px}
.dshc-menu__title{padding:6px 8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-item{display:flex;align-items:flex-start;gap:8px;width:100%;padding:7px 8px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.dshc-item:hover{background:var(--dsw-alias-bg-layer-2)}
.dshc-item[aria-checked="true"]{background:var(--dsw-alias-bg-layer-2)}
.dshc-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dshc-item:disabled{opacity:.55;cursor:default}
.dshc-item:disabled:hover{background:transparent}
.dshc-item__body{display:flex;flex-direction:column;gap:2px;min-width:0}
.dshc-item__name{font-weight:500}
.dshc-item__hint{color:var(--dsw-alias-label-secondary);font-size:11px}
.dshc-swatches{display:flex;gap:3px;margin-top:3px}
.dshc-swatch{width:10px;height:10px;border-radius:3px;border:1px solid var(--dsw-alias-border-l1)}
.dshc-sep{height:1px;margin:6px 4px;background:var(--dsw-alias-border-l1)}
.dshc-note{padding:4px 8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-panel{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base)}
.dshc-toolbar{display:flex;align-items:center;gap:8px;flex:0 0 36px;height:36px;padding:0 10px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dshc-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dshc-badge{max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;font-size:11px;color:var(--dsw-alias-brand-primary)}
.dshc-actions{display:flex;align-items:center;gap:4px;margin-left:auto}
.dshc-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;min-width:26px;padding:0 6px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.dshc-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dshc-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshc-body{position:relative;display:flex;flex:1 1 auto;min-width:0;min-height:0}
.dshc-stage{position:relative;display:flex;flex:1 1 auto;min-width:0;min-height:0}
.dshc-frame{display:block;width:100%;height:100%;border:0;background:var(--dsw-alias-bg-base)}
.dshc-overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:12px;text-align:center;z-index:4}
.dshc-ball{position:absolute;left:14px;bottom:14px;z-index:5;display:flex;align-items:center;justify-content:center;width:40px;height:40px;border:1px solid var(--dsw-alias-border-l2);border-radius:50%;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 6px 16px rgba(0,0,0,.24);cursor:pointer}
.dshc-ball:hover{background:var(--dsw-alias-bg-layer-2)}
.dshc-ball:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dshc-ball[data-open="true"]{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.dshc-ball__dot{position:absolute;right:1px;top:1px;width:10px;height:10px;border-radius:50%;border:2px solid var(--dsw-alias-bg-base);background:var(--dsw-alias-state-idle-primary)}
.dshc-ball__dot[data-state="running"]{background:var(--dsw-alias-state-success-primary)}
.dshc-ball__dot[data-state="pending"]{background:var(--dsw-alias-state-warn-primary)}
.dshc-ball__dot[data-state="error"]{background:var(--dsw-alias-state-error-primary)}
.dshc-chat{display:flex;flex-direction:column;flex:0 0 360px;width:360px;min-width:280px;max-width:46%;min-height:0;border-right:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.dshc-chat__head{display:flex;align-items:center;gap:8px;flex:0 0 36px;height:36px;padding:0 8px 0 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dshc-chat__heading{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1 1 auto}
.dshc-chat__title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dshc-chat__sub{font-size:11px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshc-chat__actions{display:flex;align-items:center;gap:2px;flex:none}
.dshc-chat__scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
.dshc-chat__empty{margin:auto;max-width:250px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.65;text-align:center}
.dshc-chat__running{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-chat__dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-success-primary);animation:dshc-pulse 1.2s ease-in-out infinite}
@keyframes dshc-pulse{0%,100%{opacity:.35}50%{opacity:1}}
.dshc-chat__note{padding:0 12px 6px;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dshc-chat__error{padding:0 12px 6px;font-size:11px;line-height:1.5;color:var(--dsw-alias-state-error-primary)}
.dshc-msg{display:flex;flex-direction:column;gap:3px;min-width:0;border-radius:10px;padding:8px 10px;font-size:12px;line-height:1.6}
.dshc-msg[data-role="user"]{align-self:flex-end;max-width:88%;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dshc-msg[data-role="assistant"]{align-self:flex-start;max-width:96%;padding-left:2px;background:transparent;color:var(--dsw-alias-label-primary)}
.dshc-msg[data-role="tool"]{align-self:flex-start;padding:0 2px;background:transparent;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-msg[data-role="error"]{align-self:flex-start;padding:0 2px;background:transparent;font-size:11px;color:var(--dsw-alias-state-error-primary)}
.dshc-msg[data-running="true"] .dshc-msg__text{opacity:.85}
.dshc-msg__text{white-space:pre-wrap;overflow-wrap:anywhere}
.dshc-msg__meta{font-size:10px;color:var(--dsw-alias-label-secondary)}
.dshc-msg--pending .dshc-msg__text{opacity:.6}
.dshc-chat__composer{display:flex;align-items:flex-end;gap:6px;padding:10px;border-top:1px solid var(--dsw-alias-border-l1)}
.dshc-chat__input{flex:1 1 auto;min-height:34px;max-height:132px;resize:none;padding:7px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.5}
.dshc-chat__input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshc-chat__input:disabled{opacity:.6;cursor:default}
.dshc-chat__send{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border:1px solid transparent;border-radius:10px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);cursor:pointer}
.dshc-chat__send:hover{filter:brightness(1.06)}
.dshc-chat__send:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dshc-chat__send:disabled{opacity:.45;cursor:default;filter:none}
.dshc-chat__send--stop{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l1)}
@media (max-width:900px){
  .dshc-chat{position:absolute;inset:0;z-index:6;width:auto;max-width:none;flex-basis:auto;border-right:0;background:var(--dsw-alias-bg-base)}
}
`

/** 注入一次样式；重复挂载只会多一个同内容 style 元素。 */
export function Styles(): React.ReactElement {
  return React.createElement('style', { 'data-dsh-canvas': 'styles' }, CSS)
}

interface IconProps {
  size?: number
}

/** 画布图标（原创 SVG：四角框 + 中心节点）。 */
export function CanvasIcon({ size = 16 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M2 5V2.8h2.2' }),
  React.createElement('path', { d: 'M14 5V2.8h-2.2' }),
  React.createElement('path', { d: 'M2 11v2.2h2.2' }),
  React.createElement('path', { d: 'M14 11v2.2h-2.2' }),
  React.createElement('circle', { cx: 8, cy: 8, r: 2.1 }),
  React.createElement('path', { d: 'M4.2 4.2 6.4 6.4M11.8 4.2 9.6 6.4M4.2 11.8l2.2-2.2M11.8 11.8 9.6 9.6' }))
}

/** 对话图标（画布内对话）。 */
export function ChatIcon({ size = 18 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M2.6 3.5h10.8v7.2H7.4L4.6 13V10.7H2.6z' }),
  React.createElement('path', { d: 'M5.2 6.2h5.6M5.2 8.2h3.6' }))
}

/** 刷新图标。 */
export function RefreshIcon({ size = 15 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M13 8a5 5 0 1 1-1.6-3.7' }),
  React.createElement('path', { d: 'M13.2 2.4v2.9h-2.9' }))
}

/** 在浏览器打开图标。 */
export function ExternalIcon({ size = 15 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M9.2 2.6h4.2v4.2' }),
  React.createElement('path', { d: 'M13.4 2.6 7.6 8.4' }),
  React.createElement('path', { d: 'M12.2 9.4v3.2a.8.8 0 0 1-.8.8H3.4a.8.8 0 0 1-.8-.8V4.6a.8.8 0 0 1 .8-.8h3.2' }))
}

/** 设计（调色板）图标。 */
export function DesignIcon({ size = 14 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M8 1.8a6.2 6.2 0 0 0 0 12.4c1 0 1.5-.6 1.5-1.4 0-.9-.7-1.2-.7-2 0-.7.6-1.2 1.4-1.2h1.1c1.6 0 2.7-1.1 2.7-2.6C14 4 11.5 1.8 8 1.8z' }),
  React.createElement('circle', { cx: 5.4, cy: 6.4, r: 0.8, fill: 'currentColor', stroke: 'none' }),
  React.createElement('circle', { cx: 8.2, cy: 4.8, r: 0.8, fill: 'currentColor', stroke: 'none' }),
  React.createElement('circle', { cx: 4.9, cy: 9.6, r: 0.8, fill: 'currentColor', stroke: 'none' }))
}

/** 发送图标（纸飞机）。 */
export function SendIcon({ size = 16 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M13.8 2.2 8.9 13.8l-1.8-4.9-4.9-1.8z' }),
  React.createElement('path', { d: 'M13.8 2.2 7.1 8.9' }))
}

/** 停止图标（方块）。 */
export function StopIcon({ size = 16 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('rect', { x: 4.6, y: 4.6, width: 6.8, height: 6.8, rx: 1.2, fill: 'currentColor', stroke: 'none' }))
}

/** 收起图标（关闭）。 */
export function CloseIcon({ size = 15 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M4 4l8 8M12 4l-8 8' }))
}

/** 在完整对话中打开（外扩箭头）。 */
export function ExpandIcon({ size = 15 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M9.6 2.6h3.8v3.8' }),
  React.createElement('path', { d: 'M13.4 2.6 8.6 7.4' }),
  React.createElement('path', { d: 'M6.4 13.4H2.6V9.6' }),
  React.createElement('path', { d: 'M2.6 13.4l4.8-4.8' }))
}
