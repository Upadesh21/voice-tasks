; Close a running Orbit (it lives in the tray) so installing or updating never stops
; with "Orbit cannot be closed".
!macro customInit
  nsExec::Exec 'taskkill /f /t /im "Orbit.exe"'
  Sleep 1000
!macroend
