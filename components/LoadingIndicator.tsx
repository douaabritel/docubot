import React from "react";

export function LoadingIndicator() {
  return (
    <div className="loading" role="status">
      <span aria-hidden="true"><i /><i /><i /></span>
      DocuBot is responding…
    </div>
  );
}
