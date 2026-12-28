import site from "./config/site.json" with { type: "json" };
import { categories, type CategoryId } from "./config/categories";
import { games } from "./config/games";
export { cabinetGames } from "./config/games";
export { site, games, categories };
export type { CabinetId, GameId } from "./config/games";
export const thumbnail = (id: string) => "/art/library/" + id + "-384.webp";
export const brand = site.name;
export const categoryPath = (id: CategoryId) => "/" + id + "/";
export const collectionPath = (id: CategoryId) => categoryPath(id) + categoryFor(id).gamesSlug + "/";
export type Game = (typeof games)[number];
export const gamePath = (game: Game) =>
  collectionPath(game.category) + game.id + "/";
export const categoryGames = (id: CategoryId) =>
  games.filter((g) => g.category === id);
export const categoryFor = (id: CategoryId) =>
  categories.find((category) => category.id === id)!;
export const publishedPaths = [
  ...site.pages.map((page) => page.path),
  ...categories.flatMap((category) => [
    categoryPath(category.id),
    ...(categoryGames(category.id).length ? [collectionPath(category.id)] : []),
  ]),
  ...games.map(gamePath),
];
export type Crumb = { label: string; path: string };
export function breadcrumbs(
  id: CategoryId,
  collection = false,
  game?: Game,
): Crumb[] {
  const crumbs = [
    { label: "Home", path: "/" },
    { label: categoryFor(id).name, path: categoryPath(id) },
  ];
  if (collection || game)
    crumbs.push({ label: "Games", path: collectionPath(id) });
  if (game) crumbs.push({ label: game.name, path: gamePath(game) });
  return crumbs;
}
