# Internal timing check using the 100 ns simulation period. External hardware uses 4 Hz.
# Asynchronous Morse and reset have no board I/O delays in this project.
create_clock -name CLK -period 100.000 [get_ports {CLK}]
derive_clock_uncertainty
