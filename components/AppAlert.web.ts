import type { AlertButton, AlertOptions } from "react-native";
export const AppAlert = {
 alert(title: string, message?: string, buttons?: AlertButton[], _options?: AlertOptions) {
  if (typeof window === "undefined") return;
  const text = [title, message].filter(Boolean).join("\n\n");
  if (!buttons?.length) { window.alert(text); return; }
  const action = buttons.find(b => b.style !== "cancel");
  const cancel = buttons.find(b => b.style === "cancel");
  if (buttons.length === 1) { window.alert(text); buttons[0].onPress?.(); return; }
  if (window.confirm(text + (action?.text ? "\n\n" + action.text + "?" : ""))) action?.onPress?.();
  else cancel?.onPress?.();
 }
};
