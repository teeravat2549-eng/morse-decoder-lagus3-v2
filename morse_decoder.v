// ============================================================================
// Morse Code Decoder with Latching LED Indicators (Moore FSM)
// Course  : Digital Circuit and Logic Design — Individual Mini Project
// Student : Last 2 Digits = 92  ->  92 mod 50 = 42
// Targets : N (— •) -> LED_N,  C (— • — •) -> LED_C
// Inputs  : X = 2'b00 (WAIT), 2'b01 (DOT), 2'b10 (DASH), 2'b11 (END > 2s)
// Reset   : Active-Low Asynchronous Master Reset (rst_n)
// ============================================================================

module morse_decoder_cn (
    input  wire       clk,
    input  wire       rst_n,   // Active-low async Master Reset
    input  wire [1:0] x,       // x[1]=X1, x[0]=X0 (00:WAIT, 01:DOT, 10:DASH, 11:END)
    output reg  [2:0] state,   // Current state Q2 Q1 Q0
    output wire       led_n,   // Latched LED for 'N' (— •)
    output wire       led_c,   // Latched LED for 'C' (— • — •)
    output wire       led_any  // Optional combined LED (led_n | led_c)
);

    // State Assignment (Binary 3-bit, 8/8 state codes used — no undefined states;
    // still requires power-up Master Reset to guarantee initial state S0)
    localparam [2:0]
        S0_IDLE  = 3'b000,
        S1_D     = 3'b001, // —
        S2_DP    = 3'b010, // — •        (Prefix of C, candidate for N)
        S3_DPD   = 3'b011, // — • —
        S4_DPDP  = 3'b100, // — • — •    (Candidate for C)
        S5_TRAP  = 3'b101, // Error / Non-matching sequence trap
        S6_LED_N = 3'b110, // Latched LED_N = 1
        S7_LED_C = 3'b111; // Latched LED_C = 1

    // Minimized 5-Variable K-Map Next-State Equations (Verified 32/32 rows)
    wire q2 = state[2], q1 = state[1], q0 = state[0];
    wire x1 = x[1],     x0 = x[0];
    wire d2, d1, d0;

    assign d2 = ( q2 & ~x1)
              | (~q0 & ~x1 &  x0)
              | ( q1 & ~x1 &  x0)
              | ( q1 & ~q0 &  x0)
              | ( q2 &  q1 &  x0)
              | ( q2 & ~q0 &  x0)
              | ( q2 & ~q1 & ~x0)
              | (~q2 &  q0 &  x1 & ~x0);

    assign d1 = ( q1 & ~x1 & ~x0)
              | (~q2 &  q1 & ~q0 &  x1)
              | ( q2 &  q1 &  x1 &  x0)
              | ( q2 & ~q0 &  x1 &  x0)
              | (~q2 & ~q1 &  q0 & ~x1 & x0);

    assign d0 = ( x1 & ~x0)
              | ( q0 & ~x0)
              | (~q0 & ~x1 &  x0)
              | ( q2 & ~x1 &  x0)
              | ( q2 & ~q1 & ~q0 &  x0)
              | ( q2 &  q1 &  q0);

    // 3x D Flip-Flops with Active-Low Asynchronous Reset
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            state <= S0_IDLE;
        else
            state <= {d2, d1, d0};
    end

    // Moore Outputs (Depend strictly on Present State; no async input glitches,
    // though multi-bit decoding still requires care for transition skew in hardware)
    assign led_n   =  q2 & q1 & ~q0; // S6 (110)
    assign led_c   =  q2 & q1 &  q0; // S7 (111)
    assign led_any =  q2 & q1;       // S6 or S7

endmodule
