import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';

const from = (name: string) => file(`src/content/${name}.json`);
const link = z.object({ label: z.string(), url: z.string() });
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

/** `**bold**` is the only markup allowed inside text fields. */
export const collections = {
  publications: defineCollection({
    loader: from('publications'),
    schema: z.object({
      type: z.enum(['journal', 'conference', 'preprint']),
      year: z.number().int(),
      /** year and month as YYYYMM, used for ordering and for the timeline */
      sort: z.number().int(),
      title: z.string(),
      authors: z.string(),
      venue: z.string(),
      links: z.array(link),
      abstract: z.string(),
      bibtex: z.string(),
    }),
  }),
  patents: defineCollection({
    loader: from('patents'),
    schema: z.object({ title: z.string(), status: z.enum(['Granted', 'Pending']), detail: z.string(), date: z.iso.date(), link, abstract: z.string() }),
  }),
  experience: defineCollection({
    loader: from('experience'),
    schema: z.object({
      role: z.string(), company: z.string(), start: month, end: month.nullable(), dates: z.string(), bullets: z.array(z.string()),
      /** name of the timeline row when it differs from `company` */
      row: z.string().optional(),
      /** true leaves the role out of the years in industry */
      academic: z.boolean().optional(),
    }),
  }),
  education: defineCollection({
    loader: from('education'),
    schema: z.object({
      degree: z.string(), school: z.string(), line: z.string(), items: z.array(z.string()), courses: z.array(z.string()),
      /** first and last month; leave both out to keep the degree off the timeline */
      start: month.optional(), end: month.optional(),
    }),
  }),
  projects: defineCollection({
    loader: from('projects'),
    schema: z.object({ name: z.string(), text: z.string(), wide: z.boolean(), status: z.literal('In progress').optional(), url: z.url().optional() }),
  }),
  olderPapers: defineCollection({
    loader: from('older-papers'),
    schema: z.object({ at: z.number(), title: z.string(), venue: z.string(), url: z.url() }),
  }),
  posts: defineCollection({
    loader: from('posts'),
    schema: z.object({ title: z.string(), url: z.url(), byline: z.string(), date: z.iso.date(), image: z.string().optional() }),
  }),
};
