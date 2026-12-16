import { create } from "zustand";

// Tournament Types

export type TournamentFormat = "KNOCKOUT" | "LEAGUE" | "LEAGUE_KNOCKOUT";

export type EligibilityType = "VILLAGE_WISE" | "OPEN" | "SELECTED_VILLAGES";

export type BallType = "TENNIS" | "LEATHER" | "RUBBER";

// Tournament Form Data

export interface TournamentFormData {
  // Step 1 - Basic Details

  tournamentName: string;
  bannerUri: string | null;

  organizerName: string;
  organizerPhone: string;

  state: string;
  district: string;
  village: string;
  groundName: string;
  groundAddress: string;
  pinCode: string;

  startDate: string;
  startTime: string;
  endDate: string;

  registrationDeadline: string;

  description: string;

  // Step 2 - Format & Rules

  format: TournamentFormat;
  ballType: BallType;
  eligibility: EligibilityType;

  selectedVillages: string[];

  totalTeams: number;
  overs: number;

  squadSize: number;
  playingPlayers: number;
  substitutePlayers: number;

  maxOversPerBowler: number;

  allowSuperOver: boolean;
  allowLastManBatting: boolean;

  rules: string[];

  // Step 3 - Prize & Fees

  entryFee: number;
  winnerPrize: number;
  runnerUpPrize: number;

  playerOfMatchPrize: number;
  playerOfSeriesPrize: number;

  bestBatsmanPrize: number;
  bestBowlerPrize: number;
  bestFielderPrize: number;

  additionalRewards: string;

  // Step 4 - Review

  acceptedTerms: boolean;
}

// Initial Form Values

const getInitialFormData = (): TournamentFormData => ({
  // Basic Details

  tournamentName: "",
  bannerUri: null,

  organizerName: "",
  organizerPhone: "",

  state: "",
  district: "",
  village: "",
  groundName: "",
  groundAddress: "",
  pinCode: "",

  startDate: "",
  startTime: "",
  endDate: "",

  registrationDeadline: "",

  description: "",

  // Format & Rules

  format: "KNOCKOUT",
  ballType: "TENNIS",
  eligibility: "VILLAGE_WISE",

  selectedVillages: [],

  totalTeams: 16,
  overs: 10,

  squadSize: 15,
  playingPlayers: 11,
  substitutePlayers: 4,

  maxOversPerBowler: 2,

  allowSuperOver: true,
  allowLastManBatting: false,

  rules: [],

  // Prize & Fees

  entryFee: 0,
  winnerPrize: 0,
  runnerUpPrize: 0,

  playerOfMatchPrize: 0,
  playerOfSeriesPrize: 0,

  bestBatsmanPrize: 0,
  bestBowlerPrize: 0,
  bestFielderPrize: 0,

  additionalRewards: "",

  // Review

  acceptedTerms: false,
});

// Store Types

interface TournamentStore {
  formData: TournamentFormData;

  currentStep: number;

  setField: <K extends keyof TournamentFormData>(
    field: K,
    value: TournamentFormData[K],
  ) => void;

  updateForm: (data: Partial<TournamentFormData>) => void;

  setStep: (step: number) => void;

  nextStep: () => void;

  previousStep: () => void;

  addRule: (rule: string) => void;

  removeRule: (index: number) => void;

  addVillage: (village: string) => void;

  removeVillage: (village: string) => void;

  resetForm: () => void;
}

// Zustand Store

export const useTournamentStore = create<TournamentStore>((set) => ({
  formData: getInitialFormData(),

  currentStep: 1,

  // Update Single Field

  setField: (field, value) =>
    set((state) => ({
      formData: {
        ...state.formData,
        [field]: value,
      },
    })),

  // Update Multiple Fields

  updateForm: (data) =>
    set((state) => ({
      formData: {
        ...state.formData,
        ...data,
      },
    })),

  // Set Current Step

  setStep: (step) =>
    set({
      currentStep: Math.max(1, Math.min(4, Math.trunc(step))),
    }),

  // Next Step

  nextStep: () =>
    set((state) => ({
      currentStep: Math.min(state.currentStep + 1, 4),
    })),

  // Previous Step

  previousStep: () =>
    set((state) => ({
      currentStep: Math.max(state.currentStep - 1, 1),
    })),

  // Add Custom Rule

  addRule: (rule) =>
    set((state) => {
      const newRule = rule.trim();

      if (!newRule) {
        return state;
      }

      const alreadyExists = state.formData.rules.some(
        (item) => item.toLowerCase() === newRule.toLowerCase(),
      );

      if (alreadyExists) {
        return state;
      }

      return {
        formData: {
          ...state.formData,

          rules: [...state.formData.rules, newRule],
        },
      };
    }),

  // Remove Custom Rule

  removeRule: (index) =>
    set((state) => ({
      formData: {
        ...state.formData,

        rules: state.formData.rules.filter((_, i) => i !== index),
      },
    })),

  // Add Selected Village

  addVillage: (village) =>
    set((state) => {
      const newVillage = village.trim();

      if (!newVillage) {
        return state;
      }

      const alreadyExists = state.formData.selectedVillages.some(
        (item) => item.toLowerCase() === newVillage.toLowerCase(),
      );

      if (alreadyExists) {
        return state;
      }

      return {
        formData: {
          ...state.formData,

          selectedVillages: [...state.formData.selectedVillages, newVillage],
        },
      };
    }),

  // Remove Selected Village

  removeVillage: (village) =>
    set((state) => ({
      formData: {
        ...state.formData,

        selectedVillages: state.formData.selectedVillages.filter(
          (item) => item !== village,
        ),
      },
    })),

  // Reset Complete Form

  resetForm: () =>
    set({
      formData: getInitialFormData(),
      currentStep: 1,
    }),
}));
