export interface GreenSuggestion {
  title: string;
  description: string;
  impact: "High" | "Medium" | "Low";
}

export async function getGreenSuggestions(systemInfo: {
  cpu?: number;
  gpu?: number;
  ram?: number;
  network?: number;
  carbon?: number;
}): Promise<GreenSuggestion[]> {
  const response = await fetch("/api/gemini/suggestions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cpu: systemInfo?.cpu,
      gpu: systemInfo?.gpu,
      ram: systemInfo?.ram,
      network: systemInfo?.network,
      carbon: systemInfo?.carbon,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data?.error || `Failed to generate AI suggestions (${response.status})`
    );
  }

  return Array.isArray(data.suggestions) ? data.suggestions : [];
}
