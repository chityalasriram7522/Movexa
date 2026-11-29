import type { VehicleType } from "@/models/vehicle.model";

export interface VehicleCategoryMeta {
  id: VehicleType;
  label: string;
  pluralLabel: string;
  tagline: string;
  capacity: string;
  baseFare: number;
  pricePerKm: number;
  waitingCharge: number;
  etaOffsetMin: number;
}

export const VEHICLE_CATALOG: VehicleCategoryMeta[] = [
  {
    id: "bike",
    label: "Bike",
    pluralLabel: "Bikes",
    tagline: "Fastest solo rides through traffic",
    capacity: "1 Rider",
    baseFare: 20,
    pricePerKm: 8,
    waitingCharge: 1,
    etaOffsetMin: 2,
  },
  {
    id: "auto",
    label: "Auto",
    pluralLabel: "Autos",
    tagline: "Everyday city rides at great value",
    capacity: "3 Seats",
    baseFare: 30,
    pricePerKm: 12,
    waitingCharge: 2,
    etaOffsetMin: 3,
  },
  {
    id: "car",
    label: "Car",
    pluralLabel: "Cars",
    tagline: "AC hatchbacks & comfortable sedans",
    capacity: "4 Seats",
    baseFare: 50,
    pricePerKm: 15,
    waitingCharge: 3,
    etaOffsetMin: 4,
  },
  {
    id: "loading",
    label: "Loading",
    pluralLabel: "Loading Vans",
    tagline: "Mini tempos for parcels & shifting",
    capacity: "Up to 750 kg",
    baseFare: 120,
    pricePerKm: 22,
    waitingCharge: 4,
    etaOffsetMin: 7,
  },
  {
    id: "truck",
    label: "Truck",
    pluralLabel: "Trucks",
    tagline: "Heavy cargo & commercial haulage",
    capacity: "Up to 3 Tons",
    baseFare: 250,
    pricePerKm: 35,
    waitingCharge: 6,
    etaOffsetMin: 10,
  },
];

export const VEHICLE_META_MAP: Record<VehicleType, VehicleCategoryMeta> =
  VEHICLE_CATALOG.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<VehicleType, VehicleCategoryMeta>
  );

export function calculateEstimatedFare(
  type: VehicleType | string,
  distanceKm: number,
  customBase?: number,
  customPerKm?: number
): number {
  const meta =
    VEHICLE_META_MAP[type as VehicleType] || VEHICLE_META_MAP.car;
  const base =
    typeof customBase === "number" && customBase > 0 ? customBase : meta.baseFare;
  const perKm =
    typeof customPerKm === "number" && customPerKm > 0
      ? customPerKm
      : meta.pricePerKm;
  const safeKm = Math.max(0.5, Number.isFinite(distanceKm) ? distanceKm : 1);
  return Math.round(base + perKm * safeKm);
}
