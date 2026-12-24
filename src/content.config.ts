import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { photoKeys } from './data/photos';

const photo = z.enum(photoKeys);

const source = z.object({
  label: z.string(),
  url: z.url(),
});

const rotaInterna = z.string().regex(/^\/(?!\/)/);

/** Arestas do grafo editorial: ver docs/06-arquitetura-editorial.md. */
const grafoEditorial = {
  aprofundamento: z.array(rotaInterna).default([]),
  relacionados: z.array(rotaInterna).default([]),
};

/**
 * Títulos aceitam um trecho entre colchetes para receber o destaque em vermelho:
 *   title: "O preço do [aluguel]"
 * Prefira títulos de 2–5 palavras quando couber. O schema limita o destaque a um trecho.
 */
const headline = z
  .string()
  .min(2)
  .refine((value) => (value.match(/\[/g) ?? []).length <= 1, {
    message: 'Use no máximo um trecho destacado entre [colchetes].',
  });

/** Temas editoriais da navegação. */
const temas = defineCollection({
  loader: file('src/content/temas.json'),
  schema: z.object({
    order: z.number().int().positive(),
    name: z.string(),
    question: z.string(),
    summary: z.string(),
    cover: photo,
  }),
});

/** Registros antigos usados para manter redirecionamentos de URLs de vídeo. */
const videos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/videos' }),
  schema: z.object({ tema: reference('temas'), draft: z.boolean().default(false) }),
});

const analises = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/analises' }),
  schema: z.object({
    title: headline,
    dek: z.string(),
    author: z.string(),
    tema: reference('temas'),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    cover: photo,
    coverAssunto: z.string().min(1),
    featured: z.boolean().default(false),
    sources: z.array(source).min(2),
    ...grafoEditorial,
    draft: z.boolean().default(false),
  }),
});

const atualidades = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/atualidades' }),
  schema: z.object({
    title: headline,
    dek: z.string(),
    author: z.string(),
    tema: reference('temas'),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    cover: photo,
    sources: z.array(source).min(2),
    ...grafoEditorial,
    draft: z.boolean().default(false),
  }),
});

export const collections = { temas, videos, analises, atualidades };
