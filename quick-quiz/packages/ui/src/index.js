import { jsx as _jsx } from "react/jsx-runtime";
export function Button({ className = '', ...props }) { return _jsx("button", { className: `qq-button ${className}`, ...props }); }
export function TextField(props) { return _jsx("input", { className: "qq-field", ...props }); }
export function TextArea(props) { return _jsx("textarea", { className: "qq-field", ...props }); }
export function StatusBadge({ children }) { return _jsx("span", { className: "qq-badge", children: children }); }
//# sourceMappingURL=index.js.map