onerror {quit -code 1}
if {![file isdirectory bounce_checks]} {vlib bounce_checks}
vlog -work bounce_checks bench.vo
vlog -work bounce_checks button_test.v
vsim -novopt -c -t 1ps -L cyclonev_ver -L altera_ver -L altera_mf_ver -L 220model_ver -L sgate_ver -L altera_lnsim_ver bounce_checks.button_test
vcd file button.vcd
vcd add /button_test/*
run -all
quit -f
