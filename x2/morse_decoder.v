// Independent educational model. Quartus synthesis source = LAGUS3.bdf only.
`timescale 1ns/1ps
module morse_decoder(input CLK,RST_N,Morse_In,
 output [2:0] X,output reg [2:0] Q, output LED_N,LED_C,PULSE,
 output reg [3:0] press,pause);
 reg prev;
 // The functional Cyclone V netlist powers up at zero. This assumption is
 // ONLY for netlist comparison. On the DIP board hold reset with key idle.
 initial begin prev=0; press=0; pause=0; Q=0; end
 wire key=Morse_In;
 wire press_clear_n=prev|key;
 wire gap_clear_n=~Morse_In;
 always @(posedge CLK) prev<=key;
 always @(posedge CLK or negedge press_clear_n)
   if(!press_clear_n) press<=0; else if(!press[3]) press<=press+1'b1;
 always @(posedge CLK or negedge gap_clear_n)
   if(!gap_clear_n) pause<=0; else if(!pause[3]) pause<=pause+1'b1;
 assign PULSE=prev & ~Morse_In & ~press[3];
 assign X={press[3],pause[3]|(PULSE & press[2]),pause[3]|(PULSE & ~press[2])};
 wire [7:0] S=8'b1 << Q;
 wire wait_x=X[1:0]==0,dot=X[1:0]==1,dash=X[1:0]==2,stop=X[1:0]==3;
 wire end_set=S[2]|S[4]|S[6]|S[7];
 wire b0=(wait_x & Q[0])|(dot & ~(S[1]|S[3]))|dash|(stop & (S[4]|S[7]));
 wire b1=(wait_x & Q[1])|(dot & S[1])|(dash & S[2])|(stop & end_set);
 wire b2=(wait_x & Q[2])|(dot & ~S[1])|(dash & (S[1]|S[3]|S[4]|S[5]))|(stop & end_set);
 wire [2:0] D={b2|X[2],b1&~X[2],b0|X[2]};
 always @(posedge CLK or negedge RST_N)
   if(!RST_N) Q<=0; else Q<=D;
 assign LED_N=S[6];
 assign LED_C=S[7];
endmodule
