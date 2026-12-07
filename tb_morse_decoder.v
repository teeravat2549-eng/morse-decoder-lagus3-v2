`timescale 1ns/1ps
// ============================================================================
// Self-Checking Testbench for Morse Code Decoder (C & N, ID **92 -> mod 50 = 42)
// Verifies expected state and LED outputs after EVERY event with $fatal
// ============================================================================

module tb_morse_decoder_cn;
    reg        clk;
    reg        rst_n;
    reg  [1:0] x;
    wire [2:0] state;
    wire       led_n, led_c, led_any;

    localparam [1:0] WAIT = 2'b00, DOT = 2'b01, DASH = 2'b10, END = 2'b11;
    localparam [2:0] S0=3'd0, S1=3'd1, S2=3'd2, S3=3'd3, S4=3'd4, S5=3'd5, S6=3'd6, S7=3'd7;

    morse_decoder_cn dut (
        .clk(clk), .rst_n(rst_n), .x(x),
        .state(state), .led_n(led_n), .led_c(led_c), .led_any(led_any)
    );

    initial clk = 0;
    always #5 clk = ~clk;

    task step_check(input [1:0] sym, input [2:0] exp_st, input exp_n, input exp_c);
        begin
            x = sym;
            @(posedge clk);
            #1;
            if (state !== exp_st || led_n !== exp_n || led_c !== exp_c || led_any !== (exp_n | exp_c)) begin
                $display("FAIL @ %0t: sym=%b got state=%0d N=%b C=%b | exp state=%0d N=%b C=%b",
                         $time, sym, state, led_n, led_c, exp_st, exp_n, exp_c);
                $fatal(1, "Assertion failed");
            end
        end
    endtask

    task do_reset;
        begin
            rst_n = 0; x = WAIT; #3;
            if (state !== S0 || led_n !== 0 || led_c !== 0) $fatal(1, "Async reset failed");
            #7; rst_n = 1;
        end
    endtask

    initial begin
        $dumpfile("morse_decoder_cn.vcd");
        $dumpvars(0, tb_morse_decoder_cn);

        // 1. Initial Master Reset
        do_reset();

        // 2. (a) N (— • + END) with wait at S2 (Strict End-of-Character)
        step_check(DASH, S1, 0, 0);
        step_check(DOT,  S2, 0, 0);
        step_check(WAIT, S2, 0, 0); // Hold at S2: LED_N must stay 0!
        step_check(END,  S6, 1, 0); // Latch LED_N = 1

        // 3. (c) Hold across multiple WAIT and repeated END cycles
        step_check(WAIT, S6, 1, 0);
        step_check(WAIT, S6, 1, 0);
        step_check(END,  S6, 1, 0);

        // 4. (d) Auto-Clear N -> C without Master Reset, plus wait at S4
        step_check(DASH, S1, 0, 0); // Immediate clear & 1st symbol of C
        step_check(DOT,  S2, 0, 0); // Must NOT flash LED_N!
        step_check(DASH, S3, 0, 0);
        step_check(DOT,  S4, 0, 0);
        step_check(WAIT, S4, 0, 0); // Hold at S4: LED_C must stay 0!
        step_check(END,  S7, 0, 1); // Latch LED_C = 1

        // 5. Back-to-back C -> C, C -> N, N -> N without Master Reset
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0);
        step_check(DASH, S3, 0, 0); step_check(DOT, S4, 0, 0); step_check(END, S7, 0, 1); // C -> C
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(END, S6, 1, 0); // C -> N
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(END, S6, 1, 0); // N -> N

        // 6. Auto-Clear when new character starts with DOT after latched LED
        step_check(DOT,  S5, 0, 0); // LED_N clears, enters TRAP
        step_check(DASH, S5, 0, 0); // Extra symbols absorbed in TRAP
        step_check(DOT,  S5, 0, 0);
        step_check(END,  S0, 0, 0); // Exit TRAP on END

        // 7. (e) Rejection: T (—), K (— • —), D (— • •), Over-length (— • — • •)
        step_check(DASH, S1, 0, 0); step_check(END, S0, 0, 0); // T
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DASH, S3, 0, 0); step_check(END, S0, 0, 0); // K
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DOT,  S5, 0, 0); step_check(END, S0, 0, 0); // D
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DASH, S3, 0, 0);
        step_check(DOT,  S4, 0, 0); step_check(DOT, S5, 0, 0); step_check(DASH, S5, 0, 0); step_check(END, S0, 0, 0); // Over-length

        // 8. Master Reset mid-character (S3), during TRAP (S5), and during latched LED (S6)
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(DASH, S3, 0, 0);
        do_reset();
        step_check(DOT, S5, 0, 0);
        do_reset();
        step_check(DASH, S1, 0, 0); step_check(DOT, S2, 0, 0); step_check(END, S6, 1, 0);
        do_reset();

        $display("ALL SELF-CHECKING VERIFICATION CASES PASSED!");
        $finish;
    end
endmodule
