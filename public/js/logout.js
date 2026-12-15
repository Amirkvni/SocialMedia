const logoutForm = document.getElementById("logout-form");

if (logoutForm) {
  logoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    Swal.fire({
      title: "Are you sure?",
      text: "You will be logged out of your account.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, logout",
      cancelButtonText: "Cancel",
    }).then((result) => {
      if (result.isConfirmed) {
        logoutForm.submit();
        Swal.fire("logout !", "", "success");
      }
    });
  });
}
