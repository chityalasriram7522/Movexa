"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useDispatch } from "react-redux";
import { useGetMe } from "@/hooks/useGetMe";
import { clearUser } from "@/redux/userSlice";

export default function InitUser() {
  const { status } = useSession();
  const fetchMe = useGetMe();
  const dispatch = useDispatch();

  useEffect(() => {
    if (status === "authenticated") {
      fetchMe();
    } else if (status === "unauthenticated") {
      dispatch(clearUser());
    }
  }, [status, fetchMe, dispatch]);

  return null;
}
