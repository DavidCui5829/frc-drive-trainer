// Reference trajectories from the real PathPlannerLib 2026.1.2 (Java): reads .path files + settings.json, prints JSON.
import com.pathplanner.lib.path.*; import com.pathplanner.lib.trajectory.*; import com.pathplanner.lib.config.*; import com.pathplanner.lib.events.*;
import edu.wpi.first.math.geometry.*; import edu.wpi.first.math.kinematics.ChassisSpeeds; import edu.wpi.first.math.system.plant.DCMotor;
import org.json.simple.*; import org.json.simple.parser.JSONParser; import java.nio.file.*; import java.lang.reflect.*; import java.util.*;
public class Ref {
  static double n(JSONObject o,String k){return ((Number)o.get(k)).doubleValue();}
  public static void main(String[] a) throws Exception {
    JSONObject st=(JSONObject)new JSONParser().parse(Files.readString(Path.of(a[0])));
    int nm=1; DCMotor g=switch((String)st.get("driveMotorType")){case "krakenX60"->DCMotor.getKrakenX60(nm);case "krakenX60FOC"->DCMotor.getKrakenX60Foc(nm);case "falcon500"->DCMotor.getFalcon500(nm);
      case "falcon500FOC"->DCMotor.getFalcon500Foc(nm);case "vortex"->DCMotor.getNeoVortex(nm);case "NEO"->DCMotor.getNEO(nm);case "CIM"->DCMotor.getCIM(nm);default->DCMotor.getMiniCIM(nm);};
    g=g.withReduction(n(st,"driveGearing"));
    ModuleConfig mc=new ModuleConfig(n(st,"driveWheelRadius"),n(st,"maxDriveSpeed"),n(st,"wheelCOF"),g,n(st,"driveCurrentLimit"),nm);
    RobotConfig cfg=new RobotConfig(n(st,"robotMass"),n(st,"robotMOI"),mc,new Translation2d(n(st,"flModuleX"),n(st,"flModuleY")),new Translation2d(n(st,"frModuleX"),n(st,"frModuleY")),
      new Translation2d(n(st,"blModuleX"),n(st,"blModuleY")),new Translation2d(n(st,"brModuleX"),n(st,"brModuleY")));
    Method fj=PathPlannerPath.class.getDeclaredMethod("fromJson",JSONObject.class);fj.setAccessible(true);
    StringBuilder out=new StringBuilder("{");boolean first=true;
    for(int i=1;i<a.length;i++){
      JSONObject pj=(JSONObject)new JSONParser().parse(Files.readString(Path.of(a[i])));
      pj.put("eventMarkers",new JSONArray());   // event commands need the robot runtime; timing is checked separately
      PathPlannerPath p=(PathPlannerPath)fj.invoke(null,pj);
      for(boolean flip:new boolean[]{false,true}){
        PathPlannerPath pp=flip?p.flipPath():p;
        PathPlannerTrajectory t=pp.getIdealTrajectory(cfg).orElseGet(()->pp.generateTrajectory(new ChassisSpeeds(),new Rotation2d(),cfg));
        if(!first)out.append(",");first=false;
        out.append("\"").append(Path.of(a[i]).getFileName()).append(flip?"|red":"|blue").append("\":{\"pts\":[");
        List<PathPoint> P=pp.getAllPathPoints();
        for(int k=0;k<P.size();k++){var q=P.get(k);out.append(k>0?",":"").append(String.format(Locale.ROOT,"[%.6f,%.6f,%.6f,%.6f]",q.position.getX(),q.position.getY(),q.waypointRelativePos,q.distanceAlongPath));}
        out.append("],\"T\":").append(String.format(Locale.ROOT,"%.6f",t.getTotalTimeSeconds())).append(",\"s\":[");
        int k=0;for(double tm=0;tm<=t.getTotalTimeSeconds()+0.02;tm+=0.02){var s=t.sample(tm);out.append(k++>0?",":"").append(String.format(Locale.ROOT,"[%.4f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f]",tm,s.pose.getX(),s.pose.getY(),s.pose.getRotation().getRadians(),
          s.fieldSpeeds.vxMetersPerSecond,s.fieldSpeeds.vyMetersPerSecond,s.fieldSpeeds.omegaRadiansPerSecond));}
        out.append("],\"st\":[");k=0;for(var s:t.getStates())out.append(k++>0?",":"").append(String.format(Locale.ROOT,"[%.6f,%.6f,%.6f,%.6f,%.6f]",s.timeSeconds,s.pose.getX(),s.pose.getY(),s.pose.getRotation().getRadians(),s.linearVelocity));
        out.append("],\"ev\":[");k=0;for(Event e:t.getEvents()){String nmE=e.getClass().getSimpleName();String tn="";
          try{Field f=e.getClass().getDeclaredField("name");f.setAccessible(true);tn=(String)f.get(e);}catch(Exception x){}
          out.append(k++>0?",":"").append(String.format(Locale.ROOT,"[\"%s\",\"%s\",%.6f]",nmE,tn,e.getTimestampSeconds()));}
        out.append("]}");
      }
    }
    System.out.println(out.append("}"));
  }
}
