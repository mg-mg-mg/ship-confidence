import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { MCP_TOOLS } from '../src/shared/contracts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const InputSchema = z
  .object({
    title: z.string().min(1),
    type: z.enum(['string', 'integer', 'number', 'boolean']),
    required: z.boolean(),
    description: z.string().min(1),
  })
  .loose();

const ActionSchema = z
  .object({
    key: z.string(),
    name: z.string(),
    function: z.string(),
    actionVerb: z.enum(['GET', 'CREATE', 'UPDATE', 'DELETE', 'TRIGGER']),
    description: z.string(),
    inputs: z.record(z.string(), InputSchema),
  })
  .loose();

const FunctionSchema = z.object({ key: z.string(), handler: z.string() }).loose();

const ManifestSchema = z
  .object({
    app: z
      .object({
        id: z.string().min(1),
        runtime: z.object({ name: z.string(), memoryMB: z.number().int(), architecture: z.string() }).loose(),
        compatibility: z.object({
          jira: z.object({ required: z.literal(true) }),
          confluence: z.object({ required: z.literal(false) }),
        }),
        rovo: z
          .object({
            tag: z.string().max(8),
            description: z.string().max(100),
            keywords: z.array(z.string()),
          })
          .loose(),
      })
      .loose(),
    modules: z
      .object({
        'jira:issuePanel': z.array(
          z.object({ key: z.string(), resource: z.string(), resolver: z.object({ function: z.string() }).loose(), title: z.string() }).loose(),
        ),
        macro: z.array(
          z.object({ key: z.string(), resource: z.string(), resolver: z.object({ function: z.string() }).loose(), title: z.string() }).loose(),
        ),
        function: z.array(FunctionSchema),
        action: z.array(ActionSchema),
        'rovo:mcp': z.array(z.object({ key: z.string(), name: z.string().max(30), tools: z.array(z.string()) }).loose()),
        'rovo:skill': z.array(
          z
            .object({
              key: z.string(),
              source: z.object({ dir: z.string() }),
              dependencies: z.object({ tools: z.array(z.string()) }).loose(),
            })
            .loose(),
        ),
        'rovo:agent': z.array(
          z
            .object({
              key: z.string(),
              name: z.string().max(30),
              prompt: z.string().min(20),
              actions: z.array(z.string()).optional(),
              skills: z.array(z.string()).optional(),
            })
            .loose(),
        ),
      })
      .loose(),
    resources: z.array(z.object({ key: z.string(), path: z.string() }).loose()),
    permissions: z.object({ scopes: z.array(z.string()) }).loose(),
  })
  .loose();

const JsonSchemaViewSchema = z
  .object({
    properties: z.record(z.string(), z.object({ type: z.string().optional() }).loose()).optional(),
    required: z.array(z.string()).optional(),
  })
  .loose();

const manifestText = readFileSync(resolve(ROOT, 'manifest.yml'), 'utf8');
const rawManifest: unknown = parse(manifestText);
const parsedManifest = ManifestSchema.safeParse(rawManifest);

if (!parsedManifest.success) {
  throw new Error(`manifest.yml does not match the Forge schema: ${parsedManifest.error.message}`);
}

const manifest = parsedManifest.data;
const actions = new Map(manifest.modules.action.map((action) => [action.key, action]));
const functions = new Map(manifest.modules.function.map((fn) => [fn.key, fn]));
const mcp = manifest.modules['rovo:mcp'][0];
const agent = manifest.modules['rovo:agent'][0];
const skill = manifest.modules['rovo:skill'][0];

describe('manifest.yml — structure', () => {
  it('allows the Jira panel and Confluence macro to read across products', () => {
    expect(manifest.app.compatibility).toEqual({ jira: { required: true }, confluence: { required: false } });
  });

  it('declares the modules the challenge bonuses need', () => {
    expect(manifest.modules['jira:issuePanel'].length).toBeGreaterThan(0);
    expect(manifest.modules.macro.length).toBeGreaterThan(0);
    expect(mcp).toBeDefined();
    expect(agent).toBeDefined();
    expect(skill).toBeDefined();
  });

  it('keeps the Rovo metadata within Atlassian limits', () => {
    const keywordLength = manifest.app.rovo.keywords.join('').length;
    expect(manifest.app.rovo.tag.length).toBeLessThanOrEqual(8);
    expect(manifest.app.rovo.description.length).toBeLessThanOrEqual(100);
    expect(keywordLength).toBeLessThanOrEqual(50);
  });

  it('points every module at a function that exists', () => {
    const referenced = [
      ...manifest.modules.action.map((action) => action.function),
      ...manifest.modules['jira:issuePanel'].map((panel) => panel.resolver.function),
      ...manifest.modules.macro.map((macro) => macro.resolver.function),
    ];
    for (const key of referenced) {
      expect(functions.has(key)).toBe(true);
    }
  });

  it('points every resource at a file that exists', () => {
    for (const resource of manifest.resources) {
      expect(existsSync(resolve(ROOT, resource.path))).toBe(true);
    }
  });
});

describe('manifest.yml — matches the shared contracts', () => {
  it('exposes exactly the contracted tools through rovo:mcp', () => {
    expect(mcp?.tools).toEqual(MCP_TOOLS.map((tool) => tool.key));
  });

  it('declares an action for every contracted tool', () => {
    for (const tool of MCP_TOOLS) {
      expect(actions.has(tool.key)).toBe(true);
    }
  });

  it.each(MCP_TOOLS.map((tool) => [tool.key, tool] as const))('%s inputs match its Zod schema', (key, tool) => {
    const action = actions.get(key);
    expect(action).toBeDefined();
    if (action === undefined) {
      return;
    }

    const jsonSchema = JsonSchemaViewSchema.parse(
      z.toJSONSchema(tool.schema, { io: 'input', unrepresentable: 'any' }),
    );
    const properties = jsonSchema.properties ?? {};
    const required = new Set(jsonSchema.required ?? []);

    expect(Object.keys(action.inputs).sort()).toEqual(Object.keys(properties).sort());

    for (const [name, property] of Object.entries(properties)) {
      const declared = action.inputs[name];
      expect(declared, `${key}.${name} is missing from manifest.yml`).toBeDefined();
      if (declared === undefined) {
        continue;
      }
      expect(declared.type, `${key}.${name} type`).toBe(property.type);
      expect(declared.required, `${key}.${name} required`).toBe(required.has(name));
      expect(declared.description.length).toBeGreaterThan(0);
    }

    expect(action.actionVerb).toBe(tool.actionVerb);
    expect(action.description.length).toBeGreaterThanOrEqual(tool.description.length / 4);
  });

  it('gives the agent exactly the actions and skills that exist', () => {
    for (const actionKey of agent?.actions ?? []) {
      expect(actions.has(actionKey)).toBe(true);
    }
    for (const skillKey of agent?.skills ?? []) {
      expect(skillKey).toBe(skill?.key);
    }
  });

  it('binds the skill to actions that exist', () => {
    for (const toolKey of skill?.dependencies.tools ?? []) {
      expect(actions.has(toolKey)).toBe(true);
    }
  });
});

describe('rovo:skill directory', () => {
  it('has a SKILL.md whose frontmatter name matches its directory', () => {
    const dir = resolve(ROOT, skill?.source.dir ?? '');
    const skillFile = resolve(dir, 'SKILL.md');
    expect(existsSync(skillFile)).toBe(true);
    const text = readFileSync(skillFile, 'utf8');
    const match = /^---\n([\s\S]*?)\n---/.exec(text);
    expect(match).not.toBeNull();
    const rawFrontmatter: unknown = parse(match?.[1] ?? '');
    const frontmatter = rawFrontmatter;
    const parsedFrontmatter = z
      .object({ name: z.string(), description: z.string().min(50), 'allowed-tools': z.string().optional() })
      .loose()
      .safeParse(frontmatter);
    expect(parsedFrontmatter.success).toBe(true);
    if (!parsedFrontmatter.success) {
      return;
    }
    expect(parsedFrontmatter.data.name).toBe(basename(dir));
    expect(parsedFrontmatter.data.name.length).toBeLessThanOrEqual(55);
    for (const toolKey of skill?.dependencies.tools ?? []) {
      expect(parsedFrontmatter.data['allowed-tools']?.split(' ')).toContain(toolKey);
    }
  });
});
