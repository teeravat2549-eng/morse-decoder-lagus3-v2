// Simulation only. The design under test is the Quartus netlist from LAGUS3.bdf.
`timescale 1ns/1ps
module variant(input clk, reset_n, key_in, output [2:0] x,q, output pulse, output [1:0] nc);
 LAGUS3 dut(.CLK(clk),.RST_N(reset_n),.Morse_In(key_in),.X2(x[2]),.X1(x[1]),.X0(x[0]),
            .Q2(q[2]),.Q1(q[1]),.Q0(q[0]),.PULSE(pulse),.LED_N(nc[1]),.LED_C(nc[0]));
endmodule
module button_test;
 reg clk=0, reset_n=0, m=0, between_clks=0, across_clk=0;
 wire [2:0] keys={m|across_clk,m|between_clks,m};
 wire [2:0] x0,x1,x2,q0,q1,q2,pulse;
 wire [1:0] n0,n1,n2;
 variant v0(clk,reset_n,keys[0],x0,q0,pulse[0],n0);
 variant v1(clk,reset_n,keys[1],x1,q1,pulse[1],n1);
 variant v2(clk,reset_n,keys[2],x2,q2,pulse[2],n2);
 // N, a single pulse between samples, and a pulse of equal width straddling a sample.
 initial begin #200; reset_n=1; m=1; #400; m=0; #100; m=1; #200; m=0; end
 initial begin #985; between_clks=1; #20; between_clks=0; end
 initial begin #1040; across_clk=1; #20; across_clk=0; end
 integer k,fd;
 initial begin
  fd=$fopen("button.csv","w");
  $fwrite(fd,"ns,rst_n,M[0],Xpre[0],Ppre[0],M[1],Xpre[1],Ppre[1],M[2],Xpre[2],Ppre[2],Qpost[0],NCpost[0],Qpost[1],NCpost[1],Qpost[2],NCpost[2]\n");
  for(k=0;k<22;k=k+1)begin
   #45; $fwrite(fd,"%0d,%b,%b,%b,%b,%b,%b,%b,%b,%b,%b,",50+100*k,reset_n,keys[0],x0,pulse[0],keys[1],x1,pulse[1],keys[2],x2,pulse[2]);
   #5; clk=1;
   #40; $fwrite(fd,"%b,%b,%b,%b,%b,%b\n",q0,n0,q1,n1,q2,n2);
   #10; clk=0;
  end
  $fclose(fd); $finish;
 end
endmodule
