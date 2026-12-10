/** Supabase Auth 錯誤轉中文 */
export function getAuthErrorMessage(error: { message?: string; code?: string; status?: number }): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "Email 或密碼錯誤";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "請先到信箱點擊驗證連結，完成 Email 驗證";
  }
  if (code === "user_already_exists" || message.includes("already registered")) {
    return "這個 Email 已經註冊過了，請直接登入";
  }
  if (code === "weak_password" || message.includes("password should")) {
    return "密碼強度不足，請使用更長或更複雜的密碼";
  }
  if (code === "same_password") {
    return "新密碼不能與舊密碼相同";
  }
  if (code.includes("rate_limit") || message.includes("rate limit") || error.status === 429) {
    return "嘗試次數太多，請稍候幾分鐘再試";
  }
  if (code === "session_not_found" || code === "session_expired") {
    return "登入狀態已過期，請重新登入";
  }
  if (message.includes("fetch failed") || message.includes("network")) {
    return "無法連線到伺服器，請檢查網路後再試";
  }
  return "發生錯誤，請稍後再試";
}
