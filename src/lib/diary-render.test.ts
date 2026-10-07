import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));

import { ColumnChart, BarList } from "@/components/diario/charts";
import { TimelineDay } from "@/components/diario/timeline";
import { LogDetails, LogMeta } from "@/components/diario/log-details";
import { LogForm } from "@/components/diario/log-form";
import { QuickMood } from "@/components/diario/quick-mood";
import { HealthTagsField } from "@/components/diario/health-tags-field";
import { parseLocalDateTime } from "./dates";
import { LOG_TYPE_VALUES } from "./diary";

const at = (d: string, t = "12:00") => parseLocalDateTime(d, t);
const baseLog = {
  id: "l1",
  childId: "c1",
  authorId: "u1",
  type: "CRISE",
  occurredAt: at("2026-10-06", "10:00"),
  mood: 4,
  intensity: 3,
  durationMin: 20,
  triggers: ["BARULHO"],
  helped: ["ABRACO"],
  location: "ESCOLA",
  antecedent: "antes <b>x</b>",
  behavior: null,
  consequence: "depois",
  sleepStart: at("2026-10-05", "21:00"),
  sleepEnd: at("2026-10-06", "07:00"),
  wakings: 0,
  sleepQuality: 3,
  foodStatus: "BEM",
  foods: ["Arroz"],
  healthTags: ["CONVULSAO"],
  note: "nota",
  createdAt: at("2026-10-06", "10:05"),
  updatedAt: at("2026-10-06", "11:05"),
};

describe("render smoke", () => {
  it("charts", () => {
    const html = renderToStaticMarkup(
      h(ColumnChart, { caption: "c", data: [{ key: "a", label: "01/10", value: 2 }, { key: "b", label: "02/10", value: 0 }] })
    );
    expect(html).toContain("01/10");
    expect(renderToStaticMarkup(h(BarList, { caption: "b", items: [{ key: "x", label: "Barulho", value: 3, detail: "50%" }] }))).toContain(
      "Barulho"
    );
  });

  it("timeline", () => {
    const html = renderToStaticMarkup(
      h(TimelineDay, {
        date: at("2026-10-06", "00:00"),
        now: at("2026-10-06", "15:00"),
        highlightId: "l1",
        items: [{ id: "l1", type: "CRISE", occurredAt: at("2026-10-06", "10:00"), summary: "Crise forte", author: "por Ana" }],
      })
    );
    expect(html).toContain("Hoje");
    expect(html).toContain("/diario/l1");
    expect(html).toContain("por Ana");
  });

  it("details for every type", () => {
    for (const type of LOG_TYPE_VALUES) {
      const html = renderToStaticMarkup(h(LogDetails, { log: { ...baseLog, type }, linkedMilestone: { title: "T", area: "SONO" } }));
      expect(html.length).toBeGreaterThan(50);
      expect(html).not.toContain("<b>x</b>");
    }
    expect(renderToStaticMarkup(h(LogMeta, { log: { ...baseLog }, author: "por você" }))).toContain("editado");
  });

  it("form for every type, new and edit", () => {
    for (const type of LOG_TYPE_VALUES) {
      const html = renderToStaticMarkup(h(LogForm, { type, childId: "c1", childName: "Pedro" }));
      expect(html).toContain(`value="${type}"`);
      const edit = renderToStaticMarkup(h(LogForm, { type, childId: "c1", childName: "Pedro", initial: baseLog }));
      expect(edit).toContain('name="id"');
    }
  });

  it("quick mood and health tags", () => {
    expect(renderToStaticMarkup(h(QuickMood, { childId: "c1", childName: "Pedro" }))).toContain("Como está Pedro agora?");
    expect(renderToStaticMarkup(h(HealthTagsField, { defaultValue: ["CONVULSAO"] }))).toContain("192");
  });
});
