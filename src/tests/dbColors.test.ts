import { describe, expect, test } from "vitest";
import {
    autoColorForName,
    colorForDb,
    dbAppearance,
    dbDisplayName,
    parseDbColorEntries,
    parseDbColors,
    serializeDbColorEntries
} from "../common/dbColors";

describe("dbDisplayName", () => {
    test("uses the KeePass database name", () => {
        expect(dbDisplayName({ name: "Tom", fileName: "C:\\x\\Other.kdbx" })).toBe("Tom");
    });
    test("falls back to file name without path and .kdbx only when name is empty", () => {
        expect(dbDisplayName({ name: "", fileName: "C:\\Users\\T\\Office.KDBX" })).toBe("Office");
        expect(dbDisplayName({ fileName: "/home/t/Team.kdbx" })).toBe("Team");
    });
    test("empty input", () => {
        expect(dbDisplayName(null)).toBe("");
        expect(dbDisplayName({})).toBe("");
    });
});

describe("parseDbColors", () => {
    test("parses pairs, separators, case and comments", () => {
        const map = parseDbColors(
            "Tom = #0040ff\r\n  Office:green\n\n// comment\n# comment\nbad line\nTeam.kdbx = rgb(1, 2, 3)\nX = not a colour!"
        );
        expect(map).toEqual({ tom: "#0040ff", office: "green", team: "rgb(1, 2, 3)" });
    });
    test("roundtrips entries preserving order and casing", () => {
        const entries = parseDbColorEntries("Tom = #0040ff\nOffice = #008000\nTeam = #ff00ff");
        expect(entries).toEqual([
            { name: "Tom", color: "#0040ff" },
            { name: "Office", color: "#008000" },
            { name: "Team", color: "#ff00ff" }
        ]);
        expect(serializeDbColorEntries(entries)).toBe(
            "Tom = #0040ff\nOffice = #008000\nTeam = #ff00ff"
        );
    });
    test("empty", () => {
        expect(parseDbColors("")).toEqual({});
        expect(parseDbColors(undefined)).toEqual({});
    });
});

describe("colours (strict exact match)", () => {
    test("configured colour wins, case-insensitive", () => {
        expect(colorForDb("TOM", parseDbColors("tom=#123456"))).toBe("#123456");
    });
    test("does not fuzzy-match partial names or file names when database name is set", () => {
        const map = parseDbColors("Tom = #0040ff");
        expect(colorForDb("Tom database", map)).toBe(autoColorForName("Tom database"));
        expect(
            dbAppearance(
                { name: "Personal passwords", fileName: "D:\\KeePass\\Tom.kdbx" },
                { dbColors: "Tom = #0040ff" }
            )?.color
        ).toBe(autoColorForName("Personal passwords"));
    });
    test("automatic colour is stable #rrggbb and differs between names", () => {
        expect(autoColorForName("Tom")).toBe(autoColorForName("tom"));
        expect(autoColorForName("Tom")).not.toBe(autoColorForName("Office"));
        expect(colorForDb("Team", {})).toMatch(/^#[0-9a-f]{6}$/);
    });
});

describe("dbAppearance", () => {
    test("defaults for old configs without the new fields", () => {
        expect(dbAppearance({ name: "Tom" }, {})).toEqual({
            name: "Tom",
            color: autoColorForName("Tom"),
            style: "barAndBackground",
            showLabel: false
        });
    });
    test("uses settings on exact database name or empty-name filename fallback", () => {
        const byName = dbAppearance(
            { name: "Tom", fileName: "C:\\x\\Other.kdbx" },
            { dbColors: "Tom=#0040ff", dbColorStyle: "text", dbColorShowLabel: true }
        );
        expect(byName).toEqual({ name: "Tom", color: "#0040ff", style: "text", showLabel: true });

        const byFile = dbAppearance(
            { name: "", fileName: "C:\\x\\Office.kdbx" },
            { dbColors: "Office=#008000", dbColorStyle: "bar", dbColorShowLabel: false }
        );
        expect(byFile).toEqual({
            name: "Office",
            color: "#008000",
            style: "bar",
            showLabel: false
        });
    });
    test("no database => null", () => {
        expect(dbAppearance(undefined, {})).toBeNull();
    });
});
