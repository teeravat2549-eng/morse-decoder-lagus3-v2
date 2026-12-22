// Run with verification/regression.mem and verification/observed.txt copied alongside.
`timescale 1ns/1ps
module tb_morse_decoder;
 reg clk=0,rst=0,key=0;
 wire [2:0] q,x; wire [3:0] p,g;
 wire n,c,pulse;
 morse_decoder dut(clk,rst,key,x,q,n,c,pulse,p,g);
 integer u,v,total=0,errors=0; reg [1:0] stimulus;
 reg [3:0] mark,ex; reg [2:0] eq; reg [1:0] led; reg rx;
 initial begin
  u=$fopen("regression.mem","r");v=$fopen("observed.txt","r");
  while($fscanf(u,"%b\n",stimulus)==1)begin
   {rst,key}=stimulus;
   if($fscanf(v,"%b %b %b %b\n",ex,eq,led,rx)!=4) $fatal(1,"missing reference");
   #45;mark={x,pulse};#5;clk=1;#40;
   if({mark,q,n,c,x[2]}!=={ex,eq,led,rx}) begin
     if(errors<5)$display("fail edge %d %b %b",total,{mark,q,n,c,x[2]},{ex,eq,led,rx}); errors=errors+1;
   end
   total=total+1;#10;clk=0;
  end
  $display("RTL vs ModelSim BDF edges=%0d mismatch=%0d",total,errors);
  if(errors||total!=16567)$fatal(1);
  $finish;
 end
endmodule
