"use client";

import { useCallback } from "react";
import { useDispatch } from "react-redux";
import axios from "axios";
import { setUser, setUserLoading, clearUser } from "@/redux/userSlice";

export function useGetMe() {
  const dispatch = useDispatch();

  const fetchMe = useCallback(async () => {
    try {
      dispatch(setUserLoading(true));
      const { data } = await axios.get("/api/user/me");
      if (data?.user) {
        dispatch(setUser(data.user));
      } else {
        dispatch(clearUser());
      }
    } catch {
      dispatch(clearUser());
    }
  }, [dispatch]);

  return fetchMe;
}
