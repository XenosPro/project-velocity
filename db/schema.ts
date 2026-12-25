import { sqliteTable, integer, text, primaryKey, index } from "drizzle-orm/sqlite-core";
export const runs=sqliteTable("runs",{
  course:integer("course").notNull(),
  runner:text("runner").notNull(),
  ticks:integer("ticks").notNull(),
  points:integer("points").notNull(),
  posted:integer("posted").notNull()
}, t=>[primaryKey({columns:[t.course,t.runner]}),index("course_times").on(t.course,t.ticks,t.points)]);
