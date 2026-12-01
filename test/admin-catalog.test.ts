import { describe, expect, it } from "vitest";
import {
  addAdminProject,
  createAdminCatalog,
  editAdminProject,
  hideAdminProject,
  markAdminRemoved,
  previewAdminProjects,
  publicAdminProject,
  publicAdminProjects,
  publishAdminLists,
  publishAdminProject,
  reorderAdminHome,
  resetAdminHome,
  saveAdminProject,
  type AdminProject,
} from "../src/lib/admin-catalog";

function project(id: string, published: boolean): AdminProject {
  return {
    id,
    name: id,
    year: "2026",
    length: "full",
    slug: id,
    text: id,
    roles: [],
    photos: [],
    tone: "bg-white",
    published,
  };
}

function book() {
  return createAdminCatalog([project("one", true), project("draft", false)], ["one"]);
}

describe("admin catalog", () => {
  it("keeps a draft off the public page", () => {
    expect(publicAdminProject(book(), "draft")).toBeNull();
    expect(publicAdminProjects(book(), "home").map((item) => item.id)).toEqual(["one"]);
  });

  it("saves a draft without publishing it", () => {
    const edited = editAdminProject(book(), { ...project("one", true), name: "Черновик" });
    const saved = saveAdminProject(edited, "one");
    expect(saved.ok).toBe(true);
    expect(publicAdminProject(saved.catalog, "one")?.name).toBe("one");
    expect(saved.catalog.stored.find((item) => item.id === "one")?.name).toBe("Черновик");
  });

  it("publishes the current copy onto the site", () => {
    const edited = editAdminProject(book(), { ...project("one", true), name: "На сайте" });
    const published = publishAdminProject(edited, "one");
    expect(published.ok).toBe(true);
    expect(publicAdminProject(published.catalog, "one")?.name).toBe("На сайте");
  });

  it("refuses a slug another project already has", () => {
    const edited = editAdminProject(book(), { ...project("one", true), slug: "draft" });
    expect(publishAdminProject(edited, "one").ok).toBe(false);
    expect(publicAdminProject(edited, "one")?.slug).toBe("one");
  });

  it("changes public order and visibility only when the list is published", () => {
    const hidden = hideAdminProject(reorderAdminHome(book(), ["draft", "one"]), "one", true);
    expect(publicAdminProjects(hidden, "home").map((item) => item.id)).toEqual(["one"]);
    expect(previewAdminProjects(hidden, "home").map((item) => item.id)).toEqual(["draft"]);
    const published = publishAdminLists(hidden);
    expect(publicAdminProjects(published, "home").map((item) => item.id)).toEqual([]);
  });

  it("drops a removed project from the site only when the list is published", () => {
    const marked = markAdminRemoved(book(), "one");
    expect(publicAdminProject(marked, "one")?.id).toBe("one");
    expect(publicAdminProject(publishAdminLists(marked), "one")).toBeNull();
  });

  it("restores list visibility without touching the published copy", () => {
    const hidden = hideAdminProject(book(), "one", true);
    const restored = resetAdminHome(hidden);
    expect(previewAdminProjects(restored, "home").map((item) => item.id)).toEqual(["one"]);
    expect(publicAdminProject(restored, "one")?.name).toBe("one");
  });

  it("adds a project as a draft, not as a public page", () => {
    const added = addAdminProject(book(), project("two", true));
    expect(publicAdminProject(added, "two")).toBeNull();
    expect(added.drafts.map((item) => item.id)).toContain("two");
  });
});
