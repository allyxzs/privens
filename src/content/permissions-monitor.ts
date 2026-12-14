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

async function collectPermissions(): Promise<PermissionAuditItem[]> {
  if (!navigator.permissions?.query) return [];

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
        // A Permissions API não revela o pedido em si: "concedida/negada"
        // é o sinal de que o site já pediu (ver limites no README).
        requestedBySite: status.state !== "prompt",
        sensitivity: item.sensitivity,
      });
      // Se a pessoa conceder/negar algo com a página aberta, o relatório
      // se atualiza na hora em vez de ficar com o retrato do carregamento.
      status.onchange = () => void sendPermissions();
    } catch {
      // Permissão não suportada neste navegador
    }
  }
  return results;
}

async function sendPermissions(): Promise<void> {
  const results = await collectPermissions();
  if (results.length === 0) return;
  try {
    await chrome.runtime.sendMessage({
      type: "PRIVENS_PERMISSIONS",
      permissions: results,
    });
  } catch {
    // Extensão recarregada/atualizada com a página aberta: sem receptor.
  }
}

void sendPermissions();
