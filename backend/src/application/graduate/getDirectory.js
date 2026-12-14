import { publicGraduate } from "../../domain/graduate/publication.js";

export function makeGetDirectory({ graduateRepository }) {
  return async function getDirectory({ q, technology, year, yearFrom, yearTo, page, limit }) {
    const result = await graduateRepository.searchDirectory({
      q,
      technology,
      graduationYear: year,
      yearFrom,
      yearTo,
      page,
      limit,
      visibility: "public",
    });
    return { ...result, items: result.items.map(publicGraduate) };
  };
}
