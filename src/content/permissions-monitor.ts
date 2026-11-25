import type { PermissionAuditItem } from "../types/privacy";

const MONITORED_PERMISSIONS: {
  name: PermissionAuditItem["name"];
  label: string;
  sensitivity: PermissionAuditItem["sensitivity"];
}[] = [
  { name: "geolocation", label: "Localização", sensitivity: "high" },
  { name: "camera", label: "Câmera", sensitivity: "high" },
  { name: "microphone", label: "Microfone", sensitivity: "high" },
  { name: "notifications", label: "Notificações", sensitivity: "medium" },
  { name: "clipboard-read", label: "Área de transferência", sensitivity: "medium" },
  { name: "persistent-storage", label: "Armazenamento persistente", sensitivity: "low" },
];

async function collectPermissions(): Promise<void> {
  if (!navigator.permissions?.query) return;

  const results: PermissionAuditItem[] = [];
  for (const item of MONITORED_PERMISSIONS) {
    try {
      const status = await navigator.permissions.query({
        name: item.name as PermissionName,
      });
      results.push({
        name: item.name,
        label: item.label,
        state: status.state,
        requestedBySite: status.state !== "prompt",
        sensitivity: item.sensitivity,
      });
    } catch {
      // Permissão não suportada neste navegador
    }
  }

  chrome.runtime.sendMessage({
    type: "PRIVENS_PERMISSIONS",
    permissions: results,
  });
}

void collectPermissions();
