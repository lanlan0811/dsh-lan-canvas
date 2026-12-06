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
/* ---------- 悬浮球：极简单色胶囊（发丝边 + 极轻分层投影，无彩色重） ---------- */
.dshc-ball{position:absolute;left:14px;bottom:14px;z-index:5;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:8px;width:88px;height:40px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;letter-spacing:.01em;box-shadow:0 1px 2px rgba(0,0,0,.04),0 8px 20px -10px rgba(0,0,0,.28);cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;transition:background-color 120ms cubic-bezier(.2,.7,.3,1),border-color 120ms cubic-bezier(.2,.7,.3,1),color 120ms cubic-bezier(.2,.7,.3,1),box-shadow 200ms cubic-bezier(.2,.7,.3,1),transform 200ms cubic-bezier(.2,.7,.3,1)}
.dshc-ball:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l2);box-shadow:0 1px 2px rgba(0,0,0,.05),0 10px 24px -10px rgba(0,0,0,.32)}
.dshc-ball:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:2px}
.dshc-ball[data-open="true"]{background:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-overlay);box-shadow:0 2px 4px rgba(0,0,0,.08),0 12px 24px -12px rgba(0,0,0,.45)}
.dshc-ball[data-open="true"]:hover{opacity:.9}
.dshc-ball[data-dragging="true"]{cursor:grabbing;transform:scale(1.03);box-shadow:0 2px 4px rgba(0,0,0,.08),0 18px 32px -14px rgba(0,0,0,.4);transition:none}
.dshc-ball svg{pointer-events:none}
.dshc-ball__label{white-space:nowrap}
/* 状态点：空闲不出现（保持安静），运行中轻微呼吸，待处理用琥珀色提醒。 */
.dshc-ball__dot{position:absolute;top:2px;right:2px;box-sizing:content-box;width:9px;height:9px;border:2px solid var(--dsw-alias-bg-overlay);border-radius:50%;background:var(--dsw-alias-label-primary)}
.dshc-ball[data-open="true"] .dshc-ball__dot{border-color:var(--dsw-alias-label-primary)}
.dshc-ball__dot[data-state="running"]{animation:dshc-breathe 1.8s cubic-bezier(.2,.7,.3,1) infinite}
.dshc-ball__dot[data-state="pending"]{background:var(--dsw-alias-state-warn-primary,#b45309)}
.dshc-ball__dot[data-state="error"]{background:var(--dsw-alias-state-error-primary,#b91c1c)}
@keyframes dshc-breathe{0%,100%{opacity:1}50%{opacity:.35}}
/* ---------- 画布对话浮窗：发丝边、无彩色重、留白优先 ---------- */
.dshc-chat{position:absolute;left:14px;bottom:66px;z-index:8;display:flex;flex-direction:column;width:min(440px,calc(100% - 28px));height:min(300px,calc(100% - 28px));min-height:0;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.04),0 20px 48px -20px rgba(0,0,0,.3);overflow:hidden;animation:dshc-chat-in 160ms ease-out}
@keyframes dshc-chat-in{from{opacity:0}to{opacity:1}}
/* 位置与尺寸由脚本按悬浮球算好后内联写入；这里保留同名默认值只为首帧兜底。 */
/* 四边 + 四角缩放热区：只贴边 6px / 角 16px，不遮标题栏按钮、输入区与发送键。 */
.dshc-chat__handle{position:absolute;z-index:2;background:transparent;touch-action:none}
.dshc-chat__handle:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:-2px}
.dshc-chat__handle[data-handle="n"]{top:0;left:16px;right:16px;height:6px;cursor:n-resize}
.dshc-chat__handle[data-handle="s"]{bottom:0;left:16px;right:16px;height:6px;cursor:s-resize}
.dshc-chat__handle[data-handle="w"]{left:0;top:16px;bottom:16px;width:6px;cursor:w-resize}
.dshc-chat__handle[data-handle="e"]{right:0;top:16px;bottom:16px;width:6px;cursor:e-resize}
.dshc-chat__handle[data-handle="nw"]{left:0;top:0;width:16px;height:16px;cursor:nwse-resize;border-top-left-radius:16px}
.dshc-chat__handle[data-handle="ne"]{right:0;top:0;width:16px;height:16px;cursor:nesw-resize;border-top-right-radius:16px}
.dshc-chat__handle[data-handle="sw"]{left:0;bottom:0;width:16px;height:16px;cursor:nesw-resize;border-bottom-left-radius:16px}
.dshc-chat__handle[data-handle="se"]{right:0;bottom:0;width:16px;height:16px;cursor:nwse-resize;border-bottom-right-radius:16px}
/* 只在右下角留一道极细斜纹提示可缩放；四条边只在 hover 时亮一条，颜色仍是无彩色。 */
.dshc-chat__handle[data-handle="se"]{color:var(--dsw-alias-label-secondary);opacity:.32;background-image:linear-gradient(135deg,transparent 0 46%,currentColor 46% 50%,transparent 50%),linear-gradient(135deg,transparent 0 68%,currentColor 68% 72%,transparent 72%)}
.dshc-chat__handle[data-handle="se"]:hover,.dshc-chat__handle[data-handle="se"]:focus-visible{opacity:.62}
.dshc-chat__handle[data-handle="n"]:hover,.dshc-chat__handle[data-handle="s"]:hover,.dshc-chat__handle[data-handle="w"]:hover,.dshc-chat__handle[data-handle="e"]:hover{background:var(--dsw-alias-label-primary);opacity:.1}
.dshc-chat__head{display:flex;align-items:center;gap:8px;flex:0 0 48px;height:48px;padding:0 10px 0 16px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay)}
.dshc-chat__dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-primary)}
.dshc-chat__dot[data-state="running"]{animation:dshc-breathe 1.8s cubic-bezier(.2,.7,.3,1) infinite}
.dshc-chat__dot[data-state="pending"]{background:var(--dsw-alias-state-warn-primary,#b45309)}
.dshc-chat__title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500;letter-spacing:-.01em}
.dshc-chat__meta{flex:none;font-size:11px;letter-spacing:.02em;color:var(--dsw-alias-label-secondary)}
.dshc-chat__actions{display:flex;align-items:center;gap:2px;margin-left:auto}
.dshc-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background-color 120ms cubic-bezier(.2,.7,.3,1),color 120ms cubic-bezier(.2,.7,.3,1)}
.dshc-iconbtn:hover{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.dshc-iconbtn:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:1px}
.dshc-chat__scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:18px 16px 12px;display:flex;flex-direction:column;gap:16px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.dshc-chat__scroll::-webkit-scrollbar{width:8px;height:8px}
.dshc-chat__scroll::-webkit-scrollbar-track{background:transparent}
.dshc-chat__scroll::-webkit-scrollbar-thumb{border:2px solid transparent;border-radius:99px;background:var(--dsw-alias-border-l2);background-clip:padding-box}
.dshc-chat__empty{margin:auto;max-width:250px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.75;text-align:center}
.dshc-chat__thinking{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.dshc-chat__thinking::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);animation:dshc-pulse 1.2s ease-in-out infinite}
@keyframes dshc-pulse{0%,100%{opacity:.3}50%{opacity:1}}
.dshc-msg[data-role="user"]{display:flex;justify-content:flex-end}
.dshc-msg__bubble{max-width:84%;padding:8px 12px;border-radius:12px;background:var(--dsw-alias-bg-layer-2);font-size:13px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
.dshc-msg__bubble[data-pending="true"]{opacity:.6}
.dshc-msg__pending{display:block;margin-top:4px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-msg[data-role="assistant"]{font-size:13px;line-height:1.72;overflow-wrap:anywhere}
.dshc-msg__typing{color:var(--dsw-alias-label-secondary);font-size:12.5px}
.dshc-md__p{margin:0 0 8px;white-space:pre-wrap}
.dshc-md__p:last-child{margin-bottom:0}
.dshc-md__h{margin:12px 0 6px;font-size:13.5px;font-weight:600;line-height:1.5;letter-spacing:-.01em}
.dshc-md__h:first-child{margin-top:0}
.dshc-md__h[data-level="2"],.dshc-md__h[data-level="3"],.dshc-md__h[data-level="4"]{font-size:13px}
.dshc-md__ul,.dshc-md__ol{margin:0 0 8px;padding-left:18px}
.dshc-md__ul li,.dshc-md__ol li{margin:2px 0}
.dshc-md__quote{margin:0 0 8px;padding:2px 0 2px 10px;border-left:2px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.dshc-md__hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:10px 0}
.dshc-md__pre{margin:8px 0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow-x:auto}
.dshc-md__block{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.6;white-space:pre}
.dshc-md__code{padding:1px 4px;border-radius:4px;background:var(--dsw-alias-bg-layer-1);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
.dshc-md__link{color:inherit;text-decoration:underline;text-decoration-color:var(--dsw-alias-border-l2);text-underline-offset:2px}
.dshc-md__link:hover{text-decoration-color:currentColor}
.dshc-reasoning{margin:0 0 6px;font-size:12.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.dshc-reasoning summary{cursor:pointer;list-style:none;user-select:none}
.dshc-reasoning summary::-webkit-details-marker{display:none}
.dshc-reasoning summary::before{content:'\\25B8';display:inline-block;width:12px;margin-right:2px;transition:transform 120ms ease}
.dshc-reasoning[open] summary::before{transform:rotate(90deg)}
.dshc-reasoning__body{margin-top:6px;padding-left:10px;border-left:1px solid var(--dsw-alias-border-l1);white-space:pre-wrap;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dshc-tool{display:flex;align-items:center;gap:8px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dshc-tool svg{flex:none;opacity:.55}
.dshc-tool__name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-primary)}
.dshc-tool__state{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-tool[data-state="failed"] .dshc-tool__name,.dshc-tool[data-state="failed"] .dshc-tool__state{color:var(--dsw-alias-state-error-primary)}
.dshc-error{display:flex;align-items:flex-start;gap:8px;font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.dshc-error__dot{flex:none;width:6px;height:6px;margin-top:7px;border-radius:50%;background:var(--dsw-alias-state-error-primary)}
.dshc-error__title{margin-right:6px;color:var(--dsw-alias-state-error-primary);font-weight:600}
.dshc-chat__note{padding:0;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.dshc-chat__error{padding:0;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-state-error-primary)}
/* 输入区不再是嵌套卡片：用一条发丝线与正文分开，整块成为浮窗的底栏。 */
.dshc-chat__composer{flex:none;display:flex;flex-direction:column;gap:8px;padding:12px 14px 14px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay)}
.dshc-chat__input{width:100%;min-height:22px;max-height:120px;padding:0;border:0;resize:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.6;outline:none}
.dshc-chat__input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.8}
.dshc-chat__input:disabled{opacity:.55;cursor:default}
.dshc-chat__tools{display:flex;align-items:center;gap:8px}
.dshc-chat__hint{margin-right:auto;font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.85}
.dshc-chat__send{display:inline-flex;flex:none;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-overlay);cursor:pointer;transition:opacity 120ms cubic-bezier(.2,.7,.3,1)}
.dshc-chat__send:hover{opacity:.85}
.dshc-chat__send:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:2px}
.dshc-chat__send:disabled{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:default;opacity:1}
/* 运行中：发送键换成文字「停止」，比小方块图标更不容易误读。 */
.dshc-chat__stop{display:inline-flex;flex:none;align-items:center;justify-content:center;height:28px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer;transition:background-color 120ms cubic-bezier(.2,.7,.3,1),border-color 120ms cubic-bezier(.2,.7,.3,1)}
.dshc-chat__stop:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-label-secondary)}
.dshc-chat__stop:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:2px}
.dshc-context{display:flex;align-items:center;gap:8px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dshc-context svg{flex:none;opacity:.55}
.dshc-context span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshc-meta{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.dshc-reasoning__preview{color:var(--dsw-alias-label-secondary);opacity:.8}
.dshc-question{margin:0;display:flex;flex-direction:column;gap:8px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-overlay)}
.dshc-question__head{display:flex;align-items:center;gap:8px}
.dshc-question__title{font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--dsw-alias-label-secondary)}
.dshc-question__head .dshc-iconbtn{margin-left:auto}
.dshc-question__text{margin:0;font-size:14px;font-weight:500;line-height:1.55;overflow-wrap:anywhere}
.dshc-question__detail{margin:0;max-height:120px;overflow:auto;font-size:12px;line-height:1.6;white-space:pre-wrap;color:var(--dsw-alias-label-secondary)}
.dshc-question__options{display:flex;flex-direction:column;gap:4px}
.dshc-question__option{display:flex;align-items:baseline;gap:8px;width:100%;padding:7px 8px;border:1px solid transparent;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:background-color 120ms cubic-bezier(.2,.7,.3,1),border-color 120ms cubic-bezier(.2,.7,.3,1)}
.dshc-question__option:hover{background:var(--dsw-alias-bg-layer-1)}
.dshc-question__option[data-selected="true"]{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1)}
.dshc-question__index{flex:none;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;background:var(--dsw-alias-bg-layer-2);font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-question__label{font-size:13px}
.dshc-question__desc{margin-left:2px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dshc-question__input{width:100%;padding:7px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}
.dshc-question__input:focus{outline:2px solid var(--dsw-alias-label-primary);outline-offset:1px}
.dshc-question__error{margin:0;font-size:11px;color:var(--dsw-alias-state-error-primary)}
.dshc-question__foot{display:flex;justify-content:flex-end;gap:8px;margin-top:2px}
.dshc-question__skip,.dshc-question__submit{height:28px;padding:0 12px;border-radius:8px;font:inherit;font-size:12px;cursor:pointer}
.dshc-question__skip{border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary)}
.dshc-question__skip:hover{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}
.dshc-question__submit{border:1px solid transparent;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-overlay)}
.dshc-question__submit:hover{opacity:.85}
.dshc-question__submit:disabled{opacity:.35;cursor:default}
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

/** 发送图标（向上箭头，宿主 composer 同款语义）。 */
export function ArrowUpIcon({ size = 16 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M8 13V3.4' }),
  React.createElement('path', { d: 'M3.8 7.2 8 3l4.2 4.2' }))
}

/** 上下文注入图标（带折角的文档）。 */
export function FileIcon({ size = 14 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M3.4 1.8h5.4l3.8 3.8v8.6H3.4z' }),
  React.createElement('path', { d: 'M8.8 1.8v3.8h3.8' }),
  React.createElement('path', { d: 'M5.4 8.4h5.2M5.4 10.8h3.8' }))
}

/** 工具调用图标（终端提示符）。 */
export function ToolIcon({ size = 14 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M2.4 3.4h11.2v9.2H2.4z' }),
  React.createElement('path', { d: 'M4.8 6.4 6.6 8l-1.8 1.6' }),
  React.createElement('path', { d: 'M8.4 9.6h2.8' }))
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

/** 收起浮窗图标（向下箭头）：胶囊展开时用它替换对话图标。 */
export function ChevronDownIcon({ size = 17 }: IconProps): React.ReactElement {
  return React.createElement('svg', {
    width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true, focusable: false,
  },
  React.createElement('path', { d: 'M3.8 6.2 8 10.4l4.2-4.2' }))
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
