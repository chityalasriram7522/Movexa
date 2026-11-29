import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface UserStateData {
  _id: string;
  name: string;
  email: string;
  role: "user" | "partner" | "admin";
  mobileNumber?: string;
  isEmailVerified: boolean;
  partnerOnboardingSteps: number;
  partnerStatus: "pending" | "approved" | "rejected";
  kycRoomId?: string;
  kycActive?: boolean;
  kycRejectionReason?: string;
  isOnline: boolean;
  location?: {
    type: "Point";
    coordinates: [number, number];
  };
}

interface UserSliceState {
  user: UserStateData | null;
  loading: boolean;
}

const initialState: UserSliceState = {
  user: null,
  loading: true,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<UserStateData | null>) => {
      state.user = action.payload;
      state.loading = false;
    },
    setUserLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    clearUser: (state) => {
      state.user = null;
      state.loading = false;
    },
  },
});

export const { setUser, setUserLoading, clearUser } = userSlice.actions;
export default userSlice.reducer;
