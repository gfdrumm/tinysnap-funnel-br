import type { GenerationResult, UploadedPhoto } from '../context/FunnelContext';

export type StartGenerationInput = {
  photo: UploadedPhoto | null;
  styleId: string | null;
  email?: string;
};

export async function startGeneration({ styleId }: StartGenerationInput): Promise<GenerationResult> {
  await new Promise((resolve) => window.setTimeout(resolve, 1200));

  return {
    id: crypto.randomUUID(),
    imageUrl: styleId ? `/02-quiz-2/assets/${styleId}.png` : '/03-lead-collection/assets/flower-field.png',
    createdAt: new Date().toISOString(),
  };
}
