"use client";

import { useEffect } from "react";

const PWD_COOKIE = "kp_staff_pwd";

/**
 * Разовый пароль сотрудника показывается один раз: после отображения
 * стираем короткоживущую cookie, чтобы он не висел в браузере.
 */
export function ClearStaffPassword() {
  useEffect(() => {
    document.cookie = `${PWD_COOKIE}=; Max-Age=0; path=/`;
  }, []);

  return null;
}
