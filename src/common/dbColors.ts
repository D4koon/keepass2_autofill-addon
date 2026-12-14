export type DbColorStyle = "bar" | "background" | "barAndBackground" | "text" | "none";

export const DB_COLOR_STYLES: DbColorStyle[] = [
    "barAndBackground",
    "bar",
    "background",
    "text",
    "none"
];

export type DbColorMap = Record<string, string>;

export interface DbColorEntry {
    name: string;
    color: string;
}

export interface DbColorSettings {
    dbColors?: string;
    dbColorStyle?: DbColorStyle;
    dbColorShowLabel?: boolean;
}

export interface DbAppearance {
    name: string;
    color: string;
    style: DbColorStyle;
    showLabel: boolean;
}

export function dbFileBaseName(fileName?: string): string {
    if (!fileName) return "";
    const base = fileName.trim().split(/[\\/]/).pop() || "";
    return base.replace(/\.kdbx$/i, "");
}

/** Name shown/used as the key: database name from KeePass, or if empty, file name without path and .kdbx. */
export function dbDisplayName(db: { name?: string; fileName?: string } | null | undefined): string {
    if (!db) return "";
    const raw = (db.name || "").trim() || dbFileBaseName(db.fileName);
    return raw.replace(/\.kdbx$/i, "");
}

function normaliseKey(name: string) {
    return name.trim().replace(/\.kdbx$/i, "").toLowerCase();
}

const COLOR_VALUE =
    /^(#[0-9a-f]{3}|#[0-9a-f]{4}|#[0-9a-f]{6}|#[0-9a-f]{8}|[a-z]+|(rgb|rgba|hsl|hsla)\([^()]*\))$/i;

/** Parses lines like "Tom = #0040ff" (also ":" as separator) preserving original casing and order. */
export function parseDbColorEntries(text: string | null | undefined): DbColorEntry[] {
    const entries: DbColorEntry[] = [];
    if (!text) return entries;
    for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("//") || /^#\s/.test(trimmed)) continue;
        const sep = trimmed.search(/[=:](?=[^=:]*$)/);
        if (sep <= 0) continue;
        const name = trimmed.substring(0, sep).trim();
        const color = trimmed.substring(sep + 1).trim();
        if (!name || !COLOR_VALUE.test(color)) continue;
        entries.push({ name, color });
    }
    return entries;
}

export function serializeDbColorEntries(entries: DbColorEntry[]): string {
    return entries
        .filter(e => e.name.trim() && COLOR_VALUE.test(e.color.trim()))
        .map(e => `${e.name.trim()} = ${e.color.trim()}`)
        .join("\n");
}

export function parseDbColors(text: string | null | undefined): DbColorMap {
    const map: DbColorMap = {};
    for (const entry of parseDbColorEntries(text)) {
        map[normaliseKey(entry.name)] = entry.color;
    }
    return map;
}

function hslToHex(h: number, s: number, l: number): string {
    const sNorm = s / 100;
    const lNorm = l / 100;
    const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = lNorm - c / 2;
    let r = 0,
        g = 0,
        b = 0;
    if (h < 60) {
        r = c;
        g = x;
    } else if (h < 120) {
        r = x;
        g = c;
    } else if (h < 180) {
        g = c;
        b = x;
    } else if (h < 240) {
        g = x;
        b = c;
    } else if (h < 300) {
        r = x;
        b = c;
    } else {
        r = c;
        b = x;
    }
    const toHex = (v: number) =>
        Math.round((v + m) * 255)
            .toString(16)
            .padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Stable automatic #rrggbb colour derived from the database name (same name => same colour). */
export function autoColorForName(name: string): string {
    const key = normaliseKey(name);
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) {
        hash ^= key.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const hue = Math.round(((hash >>> 0) * 137.508) % 360);
    return hslToHex(hue, 65, 42);
}

export function colorForDb(name: string, map: DbColorMap): string {
    return map[normaliseKey(name)] ?? autoColorForName(name);
}

export function dbAppearance(
    db: { name?: string; fileName?: string } | null | undefined,
    settings: DbColorSettings
): DbAppearance | null {
    const name = dbDisplayName(db);
    if (!name) return null;
    return {
        name,
        color: colorForDb(name, parseDbColors(settings?.dbColors)),
        style: settings?.dbColorStyle || "barAndBackground",
        showLabel: !!settings?.dbColorShowLabel
    };
}

/** Applies the database colour/label styling to a matched-login list item. */
export function applyDbAppearance(item: HTMLElement, appearance: DbAppearance | null) {
    if (!appearance) return;
    const { color, style, showLabel, name } = appearance;
    item.style.setProperty("--kee-db-color", color);
    if (style === "bar" || style === "barAndBackground") item.classList.add("kee-db-bar");
    if (style === "background" || style === "barAndBackground") item.classList.add("kee-db-bg");
    if (style === "text") item.style.color = color;
    if (showLabel) {
        const textSpan = document.createElement("span");
        textSpan.className = "kee-login-text";
        textSpan.textContent = item.textContent || "";
        item.textContent = "";
        item.classList.add("kee-db-has-label");
        item.appendChild(textSpan);

        const label = document.createElement("span");
        label.className = "kee-db-label";
        label.textContent = name;
        item.appendChild(label);
    }
}
