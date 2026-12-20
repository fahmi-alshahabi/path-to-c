import { registerRegion } from "../core/postcode";

/**
 * What to tell someone whose postcode search failed. Kept free of the DOM so it can be tested.
 * Ends with a space: the caller appends a link to the example plan.
 */
export function searchErrorMessage(
  code: string | null,
  postcode: string,
  apiMessage: string | null,
): string {
  if (code === "not_configured") return "Live EPC lookup isn't switched on yet. ";
  if (code === "not_found") {
    switch (registerRegion(postcode)) {
      case "scotland":
        return `Path to C covers England and Wales. Homes in Scotland are on the Scottish EPC Register, and Scotland has its own rules for rented homes. `;
      case "northern-ireland":
        return `Path to C covers England and Wales. Northern Ireland has its own EPC register and rules. `;
      case "crown-dependency":
        return "Path to C covers England and Wales, and the Channel Islands and Isle of Man keep their own records. ";
      default:
        return `We couldn't find any EPCs for ${postcode}. Check the postcode, or the home may never have had an EPC. `;
    }
  }
  return `${apiMessage ?? "Something went wrong."} `;
}
