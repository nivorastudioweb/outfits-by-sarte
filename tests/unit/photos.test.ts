import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { FILM_STILL, fixedPhotos, photoFor, readTarget } from "@/lib/photos";

const id = "0069a96c-5380-43ba-bef2-048754bec020";

test("a photo's name must be one of ours", () => {
  expect(readTarget("about-cover")).toEqual({ fixed: "about-cover" });
  expect(readTarget(`banner:${id}`)).toEqual({ kind: "banner", id });
  for (const key of ["", "toString", "constructor", `toString:${id}`, `staff:${id}`, "banner:1", `banner:${id}; drop table`]) expect(readTarget(key), key).toBeNull();
});
test("the original shows until the owner chooses another", () => {
  expect(photoFor(undefined, "share")).toEqual(fixedPhotos.share);
  expect(photoFor({ share: { url: "/images/a.png", alt: "" } }, "share").url).toBe("/images/a.png");
});
test("every original is on the site", () => {
  for (const { url } of [FILM_STILL, ...Object.values(fixedPhotos)]) expect(existsSync(`public${url}`), url).toBe(true);
});
