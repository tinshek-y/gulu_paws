import type { PetType } from "../../types/paws";

export const getPetTypeLabel = (type: PetType) => {
  if (type === "CAT") return "猫";
  if (type === "DOG") return "狗";
  return "其他";
};
