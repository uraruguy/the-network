import { expect, it } from "vitest";
import { daysIn, formatBirthday, NO_YEAR, parseBirthday, serializeBirthday } from "./birthday";

it("round-trips a full date and one without a year", () => {
  for (const value of ["1990-10-14", `${NO_YEAR}-02-29`]) expect(serializeBirthday(parseBirthday(value)!)).toBe(value);
  expect(parseBirthday(`${NO_YEAR}-02-29`)).toEqual({ day: 29, month: 2, year: null });
});

it("words a birthday, with the year only when it's known", () => {
  expect(formatBirthday("1990-10-14")).toBe("14 October 1990");
  expect(formatBirthday(`${NO_YEAR}-10-14`)).toBe("14 October");
  expect(formatBirthday("14/10/1990")).toBe("");
  expect(formatBirthday(null)).toBe("");
});

it("offers 29 February when the year is unknown or a leap year", () => {
  expect(daysIn(2, null)).toBe(29);
  expect(daysIn(2, 2024)).toBe(29);
  expect(daysIn(2, 2023)).toBe(28);
});
